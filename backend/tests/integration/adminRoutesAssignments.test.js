import request from 'supertest';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { app } from '../../src/app.js';
import { execute, withTransaction } from '../../src/config/db.js';
import { setIo } from '../../src/sockets/emitters.js';
import { bearer, createSession, createUser } from '../helpers/factories.js';
import { box, createColonia, createTruckWithDevice } from '../helpers/fleetFactories.js';
import { resetTestDb, setupTestDb, teardownTestDb } from '../helpers/testDb.js';

// Records every emit instead of using a real Socket.IO server.
function fakeIo(events) {
  return {
    to: (room) => ({ emit: (event, payload) => events.push({ room, event, payload }) }),
    in: () => ({ fetchSockets: async () => [], disconnectSockets: () => {} }),
  };
}

// ~1.05 km going east; "Centro" and "La Loma" are crossed, "Lejana" is not.
const path = {
  type: 'LineString',
  coordinates: [
    [-99.0, 19.0],
    [-98.99, 19.0],
  ],
};

describe('/api/v1/admin routes, assignments and shifts', () => {
  let auth;
  let colonias;
  let events;

  beforeAll(setupTestDb);
  beforeEach(async () => {
    await resetTestDb();
    events = [];
    setIo(fakeIo(events));
    const admin = await createUser({ role: 'admin' });
    auth = bearer((await createSession(admin, 'web')).accessToken);
    colonias = await withTransaction(async (conn) => ({
      centro: await createColonia(conn, 'Centro', box(-98.998, 18.999, -98.996, 19.001)),
      loma: await createColonia(conn, 'La Loma', box(-98.994, 18.999, -98.992, 19.001)),
      lejana: await createColonia(conn, 'Lejana', box(-98.9, 19.1, -98.89, 19.11)),
    }));
  });
  afterEach(() => setIo(null));
  afterAll(teardownTestDb);

  const routeBody = (overrides = {}) => ({
    name: 'Ruta 3',
    path,
    colonias: [
      { coloniaId: colonias.centro, position: 1 },
      { coloniaId: colonias.loma, position: 2 },
    ],
    schedules: [
      { weekday: 1, startTime: '06:00', endTime: '10:00' },
      { weekday: 3, startTime: '06:00', endTime: '10:00' },
    ],
    ...overrides,
  });
  const createRoute = (body = routeBody()) =>
    request(app).post('/api/v1/admin/routes').set(auth).send(body);
  const putAssignment = (routeId, body) =>
    request(app).put(`/api/v1/admin/routes/${routeId}/assignment`).set(auth).send(body);
  const createDriver = (email = 'chofer@test.local') =>
    request(app)
      .post('/api/v1/admin/drivers')
      .set(auth)
      .send({ fullName: 'Juan Chofer', phone: '5512345678', email, password: 'Clave1234' });

  it('saves the route with the stretch of each colonia', async () => {
    const res = await createRoute();
    expect(res.status).toBe(201);
    expect(res.body.warnings).toEqual([]);
    const [centro, loma] = res.body.route.colonias;
    expect(centro.entryProgressM).toBeGreaterThan(150);
    expect(centro.entryProgressM).toBeLessThan(250);
    expect(loma.entryProgressM).toBeGreaterThan(centro.exitProgressM);
    expect(res.body.route.schedules.map((s) => s.weekday)).toEqual([1, 3]);
    const [{ total }] = await execute(
      'SELECT COUNT(*) AS total FROM route_colonias WHERE entry_progress_m > 0',
    );
    expect(Number(total)).toBe(2);
    const [audit] = await execute('SELECT action FROM audit_logs');
    expect(audit.action).toBe('route.create');
  });

  it('answers 422 when the path does not cross a colonia', async () => {
    const res = await createRoute(
      routeBody({ colonias: [{ coloniaId: colonias.lejana, position: 1 }] }),
    );
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('BUSINESS_RULE');
    expect(res.body.error.message).toContain('Lejana');
  });

  it('warns when the chosen order does not match the path', async () => {
    const res = await createRoute(
      routeBody({
        colonias: [
          { coloniaId: colonias.loma, position: 1 },
          { coloniaId: colonias.centro, position: 2 },
        ],
      }),
    );
    expect(res.status).toBe(201);
    expect(res.body.warnings).toEqual([
      { code: 'COLONIA_ORDER_MISMATCH', coloniaId: colonias.centro },
    ]);
  });

  it('keeps the shifts of the days that stay when the schedule changes', async () => {
    const { body } = await createRoute();
    const driver = (await createDriver()).body;
    const { truckId } = await createTruckWithDevice();
    const monday = body.route.schedules.find((s) => s.weekday === 1);
    await request(app)
      .put(`/api/v1/admin/drivers/${driver.id}/shifts`)
      .set(auth)
      .send({ shifts: [{ routeScheduleId: monday.id, truckId }] });

    const patched = await request(app)
      .patch(`/api/v1/admin/routes/${body.route.id}`)
      .set(auth)
      .send({ schedules: [{ weekday: 1, startTime: '07:00', endTime: '11:00' }] });
    expect(patched.status).toBe(200);
    expect(patched.body.route.schedules).toEqual([
      { id: monday.id, weekday: 1, startTime: '07:00', endTime: '11:00' },
    ]);
    const shifts = await request(app).get(`/api/v1/admin/drivers/${driver.id}/shifts`).set(auth);
    expect(shifts.body.shifts).toHaveLength(1);
    expect(shifts.body.shifts[0].startTime).toBe('07:00');
  });

  it('creates, replaces and removes the assignment, with one current per route', async () => {
    const { body } = await createRoute();
    const routeId = body.route.id;
    const first = (await createDriver('uno@test.local')).body;
    const second = (await createDriver('dos@test.local')).body;
    const truckA = await createTruckWithDevice();
    const truckB = await createTruckWithDevice();
    events.length = 0;

    const assigned = await putAssignment(routeId, { truckId: truckA.truckId, driverId: first.id });
    expect(assigned.status).toBe(200);
    expect(events.map((e) => e.room).sort()).toEqual(
      [
        'admin:monitor',
        `colonia:${colonias.centro}`,
        `colonia:${colonias.loma}`,
        `user:${first.id}`,
      ].sort(),
    );
    expect(events[0]).toMatchObject({
      event: 'assignment:changed',
      payload: { routeId, action: 'assigned', truckId: truckA.truckId, driverId: first.id },
    });
    const driverView = await request(app).get(`/api/v1/admin/drivers/${first.id}`).set(auth);
    expect(driverView.body.workStatus).toBe('active');

    events.length = 0;
    const replaced = await putAssignment(routeId, { truckId: truckB.truckId, driverId: second.id });
    expect(replaced.status).toBe(200);
    expect(events.map((e) => e.room)).toEqual(
      expect.arrayContaining([`user:${first.id}`, `user:${second.id}`]),
    );
    expect(events[0].payload.action).toBe('replaced');
    const [{ total }] = await execute(
      'SELECT COUNT(*) AS total FROM route_assignments WHERE route_id = ? AND unassigned_at IS NULL',
      [routeId],
    );
    expect(Number(total)).toBe(1);

    const removed = await request(app)
      .delete(`/api/v1/admin/routes/${routeId}/assignment`)
      .set(auth);
    expect(removed.status).toBe(204);
    expect(events.at(-1).payload).toMatchObject({ action: 'removed', truckId: null });
    const route = await request(app).get(`/api/v1/admin/routes/${routeId}`).set(auth);
    expect(route.body.assignment).toBeNull();

    const actions = (await execute('SELECT action FROM audit_logs ORDER BY id')).map(
      (r) => r.action,
    );
    expect(actions).toEqual(
      expect.arrayContaining(['assignment.assign', 'assignment.replace', 'assignment.remove']),
    );
  });

  it('answers 409 for a truck that is not active or already assigned, or a busy driver', async () => {
    const first = (await createRoute()).body.route.id;
    const second = (
      await createRoute(
        routeBody({ name: 'Ruta 4', colonias: [{ coloniaId: colonias.centro, position: 1 }] }),
      )
    ).body.route.id;
    const driverA = (await createDriver('a@test.local')).body;
    const driverB = (await createDriver('b@test.local')).body;
    const truck = await createTruckWithDevice();
    const broken = await createTruckWithDevice({ status: 'maintenance' });

    expect(
      (await putAssignment(first, { truckId: truck.truckId, driverId: driverA.id })).status,
    ).toBe(200);
    const sameTruck = await putAssignment(second, { truckId: truck.truckId, driverId: driverB.id });
    const notActive = await putAssignment(second, {
      truckId: broken.truckId,
      driverId: driverB.id,
    });
    const other = await createTruckWithDevice();
    const busyDriver = await putAssignment(second, {
      truckId: other.truckId,
      driverId: driverA.id,
    });
    for (const res of [sameTruck, notActive, busyDriver]) {
      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('CONFLICT');
    }
  });

  it('saves shifts with a warning when they disagree with the assignment', async () => {
    const { body } = await createRoute();
    const driverA = (await createDriver('a@test.local')).body;
    const driverB = (await createDriver('b@test.local')).body;
    const truck = await createTruckWithDevice();
    await putAssignment(body.route.id, { truckId: truck.truckId, driverId: driverA.id });
    const [monday, wednesday] = body.route.schedules;
    events.length = 0;

    const res = await request(app)
      .put(`/api/v1/admin/drivers/${driverB.id}/shifts`)
      .set(auth)
      .send({ shifts: [{ routeScheduleId: monday.id, truckId: truck.truckId }] });
    expect(res.status).toBe(200);
    expect(res.body.warnings).toEqual([{ weekday: 1, code: 'SHIFT_CONFLICTS_ASSIGNMENT' }]);
    expect(res.body.shifts[0]).toMatchObject({ weekday: 1, route: { name: 'Ruta 3' } });
    expect(events).toEqual([
      { room: `user:${driverB.id}`, event: 'schedule:changed', payload: { driverId: driverB.id } },
    ]);

    const taken = await request(app)
      .put(`/api/v1/admin/drivers/${driverA.id}/shifts`)
      .set(auth)
      .send({ shifts: [{ routeScheduleId: monday.id, truckId: truck.truckId }] });
    expect(taken.status).toBe(409);
    const ok = await request(app)
      .put(`/api/v1/admin/drivers/${driverA.id}/shifts`)
      .set(auth)
      .send({ shifts: [{ routeScheduleId: wednesday.id, truckId: truck.truckId }] });
    expect(ok.body.warnings).toEqual([]);
  });

  it('lists drivers and the audit log with pagination', async () => {
    await createDriver('a@test.local');
    await createDriver('b@test.local');
    const drivers = await request(app).get('/api/v1/admin/drivers?pageSize=1').set(auth);
    expect(drivers.status).toBe(200);
    expect(drivers.body).toMatchObject({ page: 1, pageSize: 1, total: 2 });
    expect(drivers.body.items[0]).not.toHaveProperty('passwordHash');

    const audit = await request(app)
      .get('/api/v1/admin/auditLogs?action=user.create&pageSize=10')
      .set(auth);
    expect(audit.status).toBe(200);
    expect(audit.body.total).toBe(2);
    expect(audit.body.items[0].user.role).toBe('admin');
    expect(JSON.stringify(audit.body.items)).not.toContain('@test.local');
  });
});
