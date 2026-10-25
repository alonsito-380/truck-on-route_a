import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { app } from '../../src/app.js';
import { PRIVACY_NOTICE_VERSION } from '../../src/config/constants.js';
import { execute } from '../../src/config/db.js';
import { bearer, createUser } from '../helpers/factories.js';
import { resetTestDb, setupTestDb, teardownTestDb } from '../helpers/testDb.js';

const body = (overrides = {}) => ({
  fullName: 'Ana López',
  phone: '55 1234 5678',
  email: 'Ana@Correo.MX',
  password: 'Clave1234',
  privacyAccepted: true,
  privacyVersion: PRIVACY_NOTICE_VERSION,
  ...overrides,
});

const register = (data = body()) => request(app).post('/api/v1/auth/register').send(data);

describe('POST /api/v1/auth/register', () => {
  beforeAll(setupTestDb);
  beforeEach(resetTestDb);
  afterAll(teardownTestDb);

  it('creates a citizen with the privacy acceptance and returns working tokens', async () => {
    const res = await register();
    expect(res.status).toBe(201);
    expect(res.body.user).toMatchObject({
      role: 'citizen',
      email: 'ana@correo.mx',
      phone: '+525512345678',
      address: null,
    });
    expect(res.body.user).not.toHaveProperty('passwordHash');
    const [row] = await execute(
      'SELECT privacy_accepted_at, privacy_version FROM users WHERE id = ?',
      [res.body.user.id],
    );
    expect(row.privacy_accepted_at).not.toBeNull();
    expect(row.privacy_version).toBe(PRIVACY_NOTICE_VERSION);

    const me = await request(app).get('/api/v1/me').set(bearer(res.body.accessToken));
    expect(me.status).toBe(200);
    expect(me.body.id).toBe(res.body.user.id);
  });

  it('answers 400 without accepting the privacy notice and creates nothing', async () => {
    for (const privacyAccepted of [false, undefined]) {
      const res = await register(body({ privacyAccepted }));
      expect(res.status).toBe(400);
      expect(res.body.error.fields).toHaveProperty('privacyAccepted');
    }
    const outdated = await register(body({ privacyVersion: '2000-01' }));
    expect(outdated.status).toBe(400);
    const [{ total }] = await execute('SELECT COUNT(*) AS total FROM users');
    expect(Number(total)).toBe(0);
  });

  it('ignores a role in the body and always creates a citizen', async () => {
    const res = await register(body({ role: 'admin' }));
    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe('citizen');
  });

  it('answers 409 for an email that already has an account', async () => {
    await createUser({ email: 'ana@correo.mx' });
    const res = await register();
    expect(res.status).toBe(409);
    expect(res.body.error.fields).toHaveProperty('email');
  });

  it('lets the email of a deleted account register again', async () => {
    const old = await createUser({ email: 'ana@correo.mx' });
    // FR-056 anonymizes the account and frees its email.
    await execute("UPDATE users SET status = 'deleted', email = NULL WHERE id = ?", [old.id]);
    const res = await register();
    expect(res.status).toBe(201);
    expect(res.body.user.id).not.toBe(old.id);
  });

  it('audits user.register without personal data', async () => {
    const res = await register();
    const rows = await execute('SELECT user_id, action, details FROM audit_logs');
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ user_id: res.body.user.id, action: 'user.register' });
    const details = JSON.stringify(rows[0].details);
    for (const value of ['Ana', 'correo.mx', '5512345678', 'Clave1234']) {
      expect(details).not.toContain(value);
    }
  });

  it('rejects weak passwords and invalid phones with Spanish messages', async () => {
    const res = await register(body({ password: 'corta', phone: '123' }));
    expect(res.status).toBe(400);
    expect(res.body.error.fields.password).toMatch(/8 caracteres/);
    expect(res.body.error.fields.phone).toMatch(/10 dígitos/);
  });

  it('serves the privacy notice publicly', async () => {
    const res = await request(app).get('/api/v1/privacyNotice');
    expect(res.status).toBe(200);
    expect(res.body.version).toBe(PRIVACY_NOTICE_VERSION);
    expect(res.body.text).toContain('Aviso de privacidad');
  });
});
