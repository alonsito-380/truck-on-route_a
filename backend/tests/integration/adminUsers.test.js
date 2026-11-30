import request from 'supertest';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { app } from '../../src/app.js';
import { execute } from '../../src/config/db.js';
import { setIo } from '../../src/sockets/emitters.js';
import { TEST_PASSWORD, bearer, createSession, createUser } from '../helpers/factories.js';
import { resetTestDb, setupTestDb, teardownTestDb } from '../helpers/testDb.js';

function fakeIo(events) {
  return {
    to: (room) => ({ emit: (event, payload) => events.push({ room, event, payload }) }),
    in: () => ({ fetchSockets: async () => [], disconnectSockets: () => {} }),
  };
}

const login = (email, password = TEST_PASSWORD) =>
  request(app)
    .post('/api/v1/auth/login')
    .send({ email, password, client: 'mobile', deviceLabel: 'Pruebas' });

describe('/api/v1/admin/users', () => {
  let admin;
  let auth;
  let events;

  beforeAll(setupTestDb);
  beforeEach(async () => {
    await resetTestDb();
    events = [];
    setIo(fakeIo(events));
    admin = await createUser({ role: 'admin', fullName: 'Admin Uno' });
    auth = bearer((await createSession(admin, 'web')).accessToken);
  });
  afterEach(() => setIo(null));
  afterAll(teardownTestDb);

  const list = (query) => request(app).get('/api/v1/admin/users').query(query).set(auth);
  const patch = (id, body) => request(app).patch(`/api/v1/admin/users/${id}`).set(auth).send(body);

  it('lists with role, status and name filters and pages', async () => {
    await createUser({ fullName: 'Ana Ciudadana' });
    await createUser({ fullName: 'Beto Ciudadano', status: 'disabled' });
    await createUser({ role: 'driver', fullName: 'Carlos Chofer' });

    const citizens = await list({ role: 'citizen' });
    expect(citizens.status).toBe(200);
    expect(citizens.body.total).toBe(2);

    const disabled = await list({ status: 'disabled' });
    expect(disabled.body.items.map((u) => u.fullName)).toEqual(['Beto Ciudadano']);

    const byName = await list({ q: 'chofer' });
    expect(byName.body.items.map((u) => u.fullName)).toEqual(['Carlos Chofer']);

    const page = await list({ page: 2, pageSize: 3 });
    expect(page.body.total).toBe(4);
    expect(page.body.items).toHaveLength(1);
  });

  it('disabling closes the sessions and the login answers 401', async () => {
    const citizen = await createUser({ email: 'ana@test.local' });
    const session = await createSession(citizen);
    const res = await patch(citizen.id, { status: 'disabled' });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('disabled');
    expect(events).toContainEqual(
      expect.objectContaining({
        event: 'session:revoked',
        payload: { sessionId: session.sessionId },
      }),
    );
    expect((await request(app).get('/api/v1/me').set(bearer(session.accessToken))).status).toBe(
      401,
    );
    expect((await login('ana@test.local')).status).toBe(401);
    const [audit] = await execute("SELECT action FROM audit_logs WHERE action = 'user.disable'");
    expect(audit).toBeDefined();
  });

  it('changing the role closes the sessions and is audited', async () => {
    const citizen = await createUser();
    const session = await createSession(citizen);
    const res = await patch(citizen.id, { role: 'driver' });
    expect(res.body.role).toBe('driver');
    expect((await request(app).get('/api/v1/me').set(bearer(session.accessToken))).status).toBe(
      401,
    );
    const [audit] = await execute(
      "SELECT details FROM audit_logs WHERE action = 'user.role_change'",
    );
    expect(audit.details).toMatchObject({ from: 'citizen', to: 'driver' });
  });

  it('creates an admin who can sign in to the panel', async () => {
    const res = await request(app).post('/api/v1/admin/users').set(auth).send({
      role: 'admin',
      fullName: 'Admin Dos',
      email: 'admin2@test.local',
      password: 'Clave1234',
    });
    expect(res.status).toBe(201);
    expect(res.body.role).toBe('admin');
    const signIn = await login('admin2@test.local', 'Clave1234');
    expect(signIn.status).toBe(200);
    expect(signIn.body.user.role).toBe('admin');
  });

  it('does not create citizens from the panel', async () => {
    const res = await request(app).post('/api/v1/admin/users').set(auth).send({
      role: 'citizen',
      fullName: 'Nadie',
      email: 'nadie@test.local',
      password: 'Clave1234',
    });
    expect(res.status).toBe(400);
  });

  it('an admin cannot disable themselves or change their own role', async () => {
    expect((await patch(admin.id, { status: 'disabled' })).status).toBe(422);
    expect((await patch(admin.id, { role: 'citizen' })).status).toBe(422);
    expect((await patch(admin.id, { fullName: 'Admin Renombrado' })).status).toBe(200);
  });

  it('only admins may use it', async () => {
    const citizen = await createUser();
    const res = await request(app)
      .get('/api/v1/admin/users')
      .set(bearer((await createSession(citizen)).accessToken));
    expect(res.status).toBe(403);
  });
});
