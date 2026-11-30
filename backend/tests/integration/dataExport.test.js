import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { app } from '../../src/app.js';
import { bearer, createSession, createUser } from '../helpers/factories.js';
import { resetTestDb, setupTestDb, teardownTestDb } from '../helpers/testDb.js';

describe('GET /api/v1/me/export', () => {
  beforeAll(setupTestDb);
  beforeEach(resetTestDb);
  afterAll(teardownTestDb);

  it('returns the personal data of the user without secrets', async () => {
    const user = await createUser({ email: 'ana@test.local', fullName: 'Ana Prueba' });
    const { accessToken } = await createSession(user);
    const res = await request(app).get('/api/v1/me/export').set(bearer(accessToken));
    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.body.account).toMatchObject({
      role: 'citizen',
      fullName: 'Ana Prueba',
      email: 'ana@test.local',
    });
    expect(res.body.privacy.version).toBe('test');
    expect(res.body.sessions).toHaveLength(1);
    expect(res.body.retention.truckPositionsDays).toBeGreaterThan(0);
    const text = JSON.stringify(res.body);
    expect(text).not.toMatch(/passwordHash|password_hash|refresh_token/);
  });

  it('requires a session', async () => {
    const res = await request(app).get('/api/v1/me/export');
    expect(res.status).toBe(401);
  });
});
