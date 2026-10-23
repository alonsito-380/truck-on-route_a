import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { app } from '../../src/app.js';
import { TEST_PASSWORD, bearer, createUser } from '../helpers/factories.js';
import { resetTestDb, setupTestDb, teardownTestDb } from '../helpers/testDb.js';

// Supertest's cookie jar does not send Secure cookies over http, so cookies are forwarded by hand.
const cookieHeader = (res) => (res.headers['set-cookie'] ?? []).map((c) => c.split(';')[0]);
const cookieValue = (res, name) =>
  cookieHeader(res)
    .find((c) => c.startsWith(`${name}=`))
    ?.slice(name.length + 1);

const login = (body) =>
  request(app)
    .post('/api/v1/auth/login')
    .send({ password: TEST_PASSWORD, client: 'mobile', deviceLabel: 'Pruebas', ...body });

describe('auth API', () => {
  beforeAll(setupTestDb);
  beforeEach(resetTestDb);
  afterAll(teardownTestDb);

  it('logs in with the right password and returns tokens', async () => {
    const user = await createUser({ email: 'ana@test.local' });
    const res = await login({ email: 'ANA@test.local' });
    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({ id: user.id, role: 'citizen', email: 'ana@test.local' });
    expect(res.body.user.passwordHash).toBeUndefined();
    expect(res.body.accessToken).toBeTruthy();
    expect(res.body.refreshToken).toBeTruthy();

    const me = await request(app).get('/api/v1/me').set(bearer(res.body.accessToken));
    expect(me.status).toBe(200);
    expect(me.body.id).toBe(user.id);
  });

  it('rejects a wrong password with 401', async () => {
    await createUser({ email: 'ana@test.local' });
    const res = await login({ email: 'ana@test.local', password: 'Otra12345' });
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('rejects a disabled account with 401', async () => {
    await createUser({ email: 'ana@test.local', status: 'disabled' });
    const res = await login({ email: 'ana@test.local' });
    expect(res.status).toBe(401);
  });

  it('only lets admins into the web panel, using httpOnly cookies', async () => {
    await createUser({ email: 'ciudadano@test.local' });
    const denied = await login({ email: 'ciudadano@test.local', client: 'web' });
    expect(denied.status).toBe(403);

    await createUser({ email: 'admin@test.local', role: 'admin' });
    const res = await login({ email: 'admin@test.local', client: 'web' });
    expect(res.status).toBe(200);
    expect(res.body.accessToken).toBeUndefined();
    const raw = res.headers['set-cookie'].join('\n');
    expect(raw).toMatch(/access_token=.*HttpOnly/);
    expect(raw).toMatch(/Secure/);
    expect(raw).toMatch(/SameSite=Strict/);

    const me = await request(app).get('/api/v1/me').set('Cookie', cookieHeader(res));
    expect(me.status).toBe(200);
    expect(me.body.role).toBe('admin');
  });

  it('rotates the refresh token and rejects the old one', async () => {
    await createUser({ email: 'ana@test.local' });
    const first = await login({ email: 'ana@test.local' });

    const rotated = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: first.body.refreshToken });
    expect(rotated.status).toBe(200);
    expect(rotated.body.refreshToken).not.toBe(first.body.refreshToken);

    const reused = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: first.body.refreshToken });
    expect(reused.status).toBe(401);
  });

  it('refreshes the web session from the refresh_token cookie', async () => {
    await createUser({ email: 'admin@test.local', role: 'admin' });
    const res = await login({ email: 'admin@test.local', client: 'web' });
    const refreshCookie = `refresh_token=${cookieValue(res, 'refresh_token')}`;
    const refreshed = await request(app).post('/api/v1/auth/refresh').set('Cookie', refreshCookie);
    expect(refreshed.status).toBe(200);
    expect(cookieValue(refreshed, 'access_token')).toBeTruthy();
  });

  it('logout revokes the session', async () => {
    await createUser({ email: 'ana@test.local' });
    const res = await login({ email: 'ana@test.local' });
    const auth = bearer(res.body.accessToken);

    const out = await request(app).post('/api/v1/auth/logout').set(auth);
    expect(out.status).toBe(204);

    const me = await request(app).get('/api/v1/me').set(auth);
    expect(me.status).toBe(401);
    const refreshed = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: res.body.refreshToken });
    expect(refreshed.status).toBe(401);
  });
});
