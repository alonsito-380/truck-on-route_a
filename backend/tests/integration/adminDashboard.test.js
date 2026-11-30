import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { app } from '../../src/app.js';
import { bearer, createSession, createUser } from '../helpers/factories.js';
import { createTruckWithDevice } from '../helpers/fleetFactories.js';
import { resetTestDb, setupTestDb, teardownTestDb } from '../helpers/testDb.js';

describe('admin dashboard and truck search', () => {
  beforeAll(setupTestDb);
  beforeEach(resetTestDb);
  afterAll(teardownTestDb);

  it('counts trucks by status and filters the truck list', async () => {
    const admin = await createUser({ role: 'admin' });
    const { accessToken } = await createSession(admin, 'web');
    const first = await createTruckWithDevice();
    await createTruckWithDevice({ status: 'out_of_service' });

    const summary = await request(app).get('/api/v1/admin/dashboard').set(bearer(accessToken));
    expect(summary.status).toBe(200);
    expect(summary.body.trucks.total).toBe(2);
    expect(summary.body.trucks.out_of_service).toBe(1);
    expect(summary.body).toHaveProperty('routesToday');
    expect(summary.body).toHaveProperty('noticesToday');

    const search = await request(app)
      .get(`/api/v1/admin/trucks?q=${first.deviceUid}`)
      .set(bearer(accessToken));
    expect(search.body.items.map((t) => t.id)).toEqual([first.truckId]);
    const outOfService = await request(app)
      .get('/api/v1/admin/trucks?displayStatus=out_of_service')
      .set(bearer(accessToken));
    expect(outOfService.body.items).toHaveLength(1);
  });

  it('is only for administrators', async () => {
    const citizen = await createUser();
    const { accessToken } = await createSession(citizen);
    const res = await request(app).get('/api/v1/admin/dashboard').set(bearer(accessToken));
    expect(res.status).toBe(403);
  });
});
