import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { app } from '../../src/app.js';
import { execute } from '../../src/config/db.js';
import { bearer, createSession, createUser } from '../helpers/factories.js';
import { resetTestDb, setupTestDb, teardownTestDb } from '../helpers/testDb.js';

const truckBody = (overrides = {}) => ({
  economicNumber: 'ECO-101',
  plates: 'abc-123',
  status: 'active',
  deviceUid: 'GPS-101',
  ...overrides,
});

const sendPosition = (deviceUid, key) =>
  request(app)
    .post('/api/v1/gps/positions')
    .set('X-Device-Id', deviceUid)
    .set('X-Device-Key', key)
    .send({ lat: 19.43, lng: -99.13, recordedAt: new Date().toISOString() });

async function auditActions() {
  const rows = await execute('SELECT action FROM audit_logs ORDER BY id');
  return rows.map((row) => row.action);
}

describe('/api/v1/admin/trucks', () => {
  let auth;

  beforeAll(setupTestDb);
  beforeEach(async () => {
    await resetTestDb();
    const admin = await createUser({ role: 'admin' });
    auth = bearer((await createSession(admin, 'web')).accessToken);
  });
  afterAll(teardownTestDb);

  const create = (body = truckBody()) =>
    request(app).post('/api/v1/admin/trucks').set(auth).send(body);

  it('returns the device key once on create and never in the listing', async () => {
    const res = await create();
    expect(res.status).toBe(201);
    expect(res.body.deviceKey).toMatch(/^[\w-]{40,}$/);
    expect(res.body.truck).toMatchObject({
      economicNumber: 'ECO-101',
      plates: 'ABC-123',
      status: 'active',
      device: { deviceUid: 'GPS-101', isEnabled: true },
    });

    const list = await request(app).get('/api/v1/admin/trucks').set(auth);
    expect(list.status).toBe(200);
    expect(list.body.total).toBe(1);
    expect(JSON.stringify(list.body)).not.toContain(res.body.deviceKey);
    expect(JSON.stringify(list.body)).not.toMatch(/keyHash|key_hash|deviceKey/);

    expect((await sendPosition('GPS-101', res.body.deviceKey)).status).toBe(202);
  });

  it('answers 409 for a duplicated economic number or plates', async () => {
    await create();
    const sameNumber = await create(truckBody({ plates: 'OTRA-1', deviceUid: 'GPS-2' }));
    const samePlates = await create(truckBody({ economicNumber: 'ECO-2', deviceUid: 'GPS-3' }));
    expect(sameNumber.status).toBe(409);
    expect(sameNumber.body.error.fields).toHaveProperty('economicNumber');
    expect(samePlates.status).toBe(409);
    expect(samePlates.body.error.fields).toHaveProperty('plates');
  });

  it('retires a truck on DELETE and its GPS gets 403 afterwards', async () => {
    const { body } = await create();
    const res = await request(app).delete(`/api/v1/admin/trucks/${body.truck.id}`).set(auth);
    expect(res.status).toBe(204);
    const [row] = await execute('SELECT status FROM trucks WHERE id = ?', [body.truck.id]);
    expect(row.status).toBe('retired');
    const gps = await sendPosition('GPS-101', body.deviceKey);
    expect(gps.status).toBe(403);
    expect(gps.body.error.code).toBe('TRUCK_RETIRED');
    const list = await request(app).get('/api/v1/admin/trucks').set(auth);
    expect(list.body.total).toBe(0);
  });

  it('rotateKey invalidates the previous key', async () => {
    const { body } = await create();
    const rotated = await request(app)
      .post(`/api/v1/admin/trucks/${body.truck.id}/device/rotateKey`)
      .set(auth);
    expect(rotated.status).toBe(200);
    expect(rotated.body.deviceKey).not.toBe(body.deviceKey);
    expect((await sendPosition('GPS-101', body.deviceKey)).status).toBe(401);
    expect((await sendPosition('GPS-101', rotated.body.deviceKey)).status).toBe(202);
  });

  it('updates the status and the device, and audits every write', async () => {
    const { body } = await create();
    const id = body.truck.id;
    const patched = await request(app)
      .patch(`/api/v1/admin/trucks/${id}`)
      .set(auth)
      .send({ status: 'maintenance' });
    expect(patched.status).toBe(200);
    expect(patched.body.displayStatus).toBe('out_of_service');
    const device = await request(app)
      .patch(`/api/v1/admin/trucks/${id}/device`)
      .set(auth)
      .send({ isEnabled: false });
    expect(device.body.device.isEnabled).toBe(false);
    await request(app).post(`/api/v1/admin/trucks/${id}/device/rotateKey`).set(auth);
    await request(app).delete(`/api/v1/admin/trucks/${id}`).set(auth);

    expect(await auditActions()).toEqual([
      'truck.create',
      'truck.update',
      'device.update',
      'device.rotate_key',
      'truck.retire',
    ]);
  });

  it('answers 403 to citizens and drivers', async () => {
    for (const role of ['citizen', 'driver']) {
      const user = await createUser({ role });
      const token = (await createSession(user)).accessToken;
      const res = await request(app).get('/api/v1/admin/trucks').set(bearer(token));
      expect(res.status).toBe(403);
    }
  });
});
