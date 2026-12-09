import request from 'supertest';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { app } from '../../src/app.js';
import { execute } from '../../src/config/db.js';
import { setIo } from '../../src/sockets/emitters.js';
import { serviceDate, weekday } from '../../src/utils/time.js';
import { bearer, createSession, createUser } from '../helpers/factories.js';
import {
  assignTruck,
  createRouteWithColonias,
  createTruckWithDevice,
} from '../helpers/fleetFactories.js';
import { resetTestDb, setupTestDb, teardownTestDb } from '../helpers/testDb.js';

const fakeIo = {
  to: () => ({ emit: () => {} }),
  in: () => ({ fetchSockets: async () => [], disconnectSockets: () => {} }),
};

describe('/api/v1/driver/me', () => {
  let driver;
  let auth;
  let route;
  let truckId;

  beforeAll(setupTestDb);
  beforeEach(async () => {
    await resetTestDb();
    setIo(fakeIo);
    driver = await createUser({ role: 'driver' });
    auth = bearer((await createSession(driver)).accessToken);
    route = await createRouteWithColonias({ name: 'Ruta 3' });
    ({ truckId } = await createTruckWithDevice());
  });
  afterEach(() => setIo(null));
  afterAll(teardownTestDb);

  const get = (path, headers = auth) => request(app).get(`/api/v1/driver/me${path}`).set(headers);

  it('answers 403 to a citizen', async () => {
    const citizen = await createUser();
    const res = await get('/status', bearer((await createSession(citizen)).accessToken));
    expect(res.status).toBe(403);
  });

  it('is inactive with no route assigned', async () => {
    const status = await get('/status');
    expect(status.status).toBe(200);
    expect(status.body).toEqual({ status: 'inactive', assignment: null });
    const today = await get('/today');
    expect(today.status).toBe(200);
    expect(today.body).toBeNull();
  });

  it('shows the assigned truck, the route and its colonias in order', async () => {
    await assignTruck({ routeId: route.routeId, truckId, driverId: driver.id });
    const status = await get('/status');
    expect(status.body.status).toBe('active');
    expect(status.body.assignment.route).toEqual({ id: route.routeId, name: 'Ruta 3' });
    expect(status.body.assignment.truck.id).toBe(truckId);

    const today = await get('/today');
    expect(today.body.serviceToday).toBe(true);
    expect(today.body.route.path.type).toBe('LineString');
    expect(today.body.route.colonias.map((c) => c.name)).toEqual(['Centro', 'La Loma']);
    expect(today.body.route.colonias[0].approxTime).toMatch(/^\d{2}:\d{2}$/);
    expect(today.body.shift).toEqual({ startTime: '00:00', endTime: '23:59' });
  });

  it('stays active without service today and gives the next shift', async () => {
    await execute('DELETE FROM route_schedules WHERE route_id = ? AND weekday = ?', [
      route.routeId,
      weekday(),
    ]);
    await assignTruck({ routeId: route.routeId, truckId, driverId: driver.id });
    expect((await get('/status')).body.status).toBe('active');
    const today = await get('/today');
    expect(today.body.serviceToday).toBe(false);
    expect(today.body.route).toEqual({ id: route.routeId, name: 'Ruta 3' });
    expect(today.body.next.startTime).toBe('00:00');
    expect(today.body.next.date > serviceDate()).toBe(true);
  });

  it('follows the assignment, not driver_shifts, when they disagree', async () => {
    const other = await createRouteWithColonias({ name: 'Ruta 9', coloniaSuffix: ' 2' });
    const [schedule] = await execute(
      'SELECT id FROM route_schedules WHERE route_id = ? AND weekday = ?',
      [other.routeId, weekday()],
    );
    const otherTruck = await createTruckWithDevice();
    await execute(
      'INSERT INTO driver_shifts (driver_id, route_schedule_id, truck_id) VALUES (?, ?, ?)',
      [driver.id, schedule.id, otherTruck.truckId],
    );
    expect((await get('/status')).body.status).toBe('inactive');

    await assignTruck({ routeId: route.routeId, truckId, driverId: driver.id });
    const status = await get('/status');
    expect(status.body.assignment.route.name).toBe('Ruta 3');
    expect((await get('/today')).body.route.name).toBe('Ruta 3');

    const schedulePage = await get('/schedule');
    const day = schedulePage.body.days.find((d) => d.weekday === weekday());
    expect(day).toMatchObject({ works: true, route: { name: 'Ruta 9' } });
  });

  it('changes status after the admin assigns and removes the route', async () => {
    const admin = await createUser({ role: 'admin' });
    const adminAuth = bearer((await createSession(admin, 'web')).accessToken);
    const put = await request(app)
      .put(`/api/v1/admin/routes/${route.routeId}/assignment`)
      .set(adminAuth)
      .send({ truckId, driverId: driver.id });
    expect(put.status).toBe(200);
    expect((await get('/status')).body.status).toBe('active');

    const del = await request(app)
      .delete(`/api/v1/admin/routes/${route.routeId}/assignment`)
      .set(adminAuth);
    expect(del.status).toBeLessThan(300);
    expect((await get('/status')).body).toEqual({ status: 'inactive', assignment: null });
  });

  it('returns the offline bundle with every route the driver needs', async () => {
    const other = await createRouteWithColonias({ name: 'Ruta 9', coloniaSuffix: ' 2' });
    const [schedule] = await execute('SELECT id FROM route_schedules WHERE route_id = ? LIMIT 1', [
      other.routeId,
    ]);
    await execute(
      'INSERT INTO driver_shifts (driver_id, route_schedule_id, truck_id) VALUES (?, ?, ?)',
      [driver.id, schedule.id, truckId],
    );
    await assignTruck({ routeId: route.routeId, truckId, driverId: driver.id });

    const res = await get('/offline');
    expect(res.status).toBe(200);
    expect(res.body.status.status).toBe('active');
    expect(res.body.today.serviceToday).toBe(true);
    expect(res.body.schedule.days).toHaveLength(7);
    expect(res.body.routes.map((r) => r.name)).toEqual(['Ruta 3', 'Ruta 9']);
    expect(res.body.bbox).toHaveLength(4);
    expect(Date.parse(res.body.generatedAt)).not.toBeNaN();
  });

  const post = (path, body, headers = auth) =>
    request(app).post(`/api/v1/driver/me${path}`).set(headers).send(body);

  it('shows the truck status and starts and finishes the route of today once', async () => {
    await assignTruck({ routeId: route.routeId, truckId, driverId: driver.id });
    const before = await get('/today');
    expect(before.body.run).toBeNull();
    expect(before.body.truck.displayStatus).toBe('no_signal');

    expect((await post('/route/finish')).status).toBe(409);
    const start = await post('/route/start');
    expect(start.status).toBe(200);
    expect(Date.parse(start.body.startedAt)).not.toBeNaN();
    expect(start.body.finishedAt).toBeNull();
    expect((await post('/route/start')).body.error.message).toBe('Ya iniciaste la ruta de hoy');

    const finish = await post('/route/finish');
    expect(finish.status).toBe(200);
    expect(finish.body.finishedAt).not.toBeNull();
    expect((await get('/today')).body.run.finishedAt).not.toBeNull();
    expect((await post('/route/finish')).status).toBe(409);
  });

  it('cannot start a route without an assignment or on a day without service', async () => {
    expect((await post('/route/start')).status).toBe(409);
    await execute('DELETE FROM route_schedules WHERE route_id = ? AND weekday = ?', [
      route.routeId,
      weekday(),
    ]);
    await assignTruck({ routeId: route.routeId, truckId, driverId: driver.id });
    expect((await post('/route/start')).status).toBe(422);
  });

  it('sends a problem report that the admin sees in the panel and can attend', async () => {
    await assignTruck({ routeId: route.routeId, truckId, driverId: driver.id });
    expect((await post('/reports', { kind: 'other' })).status).toBe(400);
    const created = await post('/reports', { kind: 'breakdown', comment: ' Llanta ponchada ' });
    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({
      kind: 'breakdown',
      comment: 'Llanta ponchada',
      truck: { id: truckId },
      route: { id: route.routeId, name: 'Ruta 3' },
      resolvedAt: null,
    });

    const admin = await createUser({ role: 'admin' });
    const adminAuth = bearer((await createSession(admin, 'web')).accessToken);
    const adminGet = (path) => request(app).get(`/api/v1/admin${path}`).set(adminAuth);
    expect((await adminGet('/dashboard')).body.openReports).toBe(1);
    const trucks = await adminGet('/trucks');
    expect(trucks.body.items.find((t) => t.id === truckId).openReports).toBe(1);
    const open = await adminGet('/reports');
    expect(open.body.items).toHaveLength(1);
    expect(open.body.items[0].driver.fullName).toBe('Persona de Prueba');

    const resolved = await request(app)
      .post(`/api/v1/admin/reports/${created.body.id}/resolve`)
      .set(adminAuth);
    expect(resolved.status).toBe(200);
    expect(resolved.body.resolvedAt).not.toBeNull();
    expect((await adminGet('/reports')).body.items).toHaveLength(0);
    expect((await adminGet('/reports?status=all')).body.items).toHaveLength(1);
    expect((await adminGet('/dashboard')).body.openReports).toBe(0);
  });

  it('answers 403 to a citizen that tries to report', async () => {
    const citizen = await createUser();
    const res = await post(
      '/reports',
      { kind: 'road_closed' },
      bearer((await createSession(citizen)).accessToken),
    );
    expect(res.status).toBe(403);
  });
});
