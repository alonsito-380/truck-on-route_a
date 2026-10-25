import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { app } from '../../src/app.js';
import { execute } from '../../src/config/db.js';
import { clearSentMail, getSentMail } from '../../src/services/mail/mailService.js';
import { bearer, createSession, createUser } from '../helpers/factories.js';
import { resetTestDb, setupTestDb, teardownTestDb } from '../helpers/testDb.js';

const EMAIL = 'ana@test.local';
const forgot = (email = EMAIL) => request(app).post('/api/v1/auth/password/forgot').send({ email });
const reset = (code, newPassword = 'NuevaClave99') =>
  request(app).post('/api/v1/auth/password/reset').send({ email: EMAIL, code, newPassword });
const login = (password) =>
  request(app)
    .post('/api/v1/auth/login')
    .send({ email: EMAIL, password, client: 'mobile', deviceLabel: 'Pruebas' });

/** Waits for the background email and returns the code it contains. */
async function codeFromMail(count = 1) {
  await vi.waitFor(() => expect(getSentMail()).toHaveLength(count));
  const mail = getSentMail()[count - 1];
  return mail.text.match(/es (\d{6});/)[1];
}

const wrongCode = (code) => String((Number(code) + 1) % 1_000_000).padStart(6, '0');

describe('/api/v1/auth/password', () => {
  let user;

  beforeAll(setupTestDb);
  beforeEach(async () => {
    await resetTestDb();
    clearSentMail();
    user = await createUser({ email: EMAIL, fullName: 'Ana' });
  });
  afterAll(teardownTestDb);

  it('forgot always answers 202 and only mails existing accounts', async () => {
    const unknown = await forgot('nadie@test.local');
    expect(unknown.status).toBe(202);
    const known = await forgot();
    expect(known.status).toBe(202);
    const code = await codeFromMail();
    const [mail] = getSentMail();
    expect(mail.to[0].address).toBe(EMAIL);
    expect(mail.text).toContain('vence en 60 minutos');
    const [row] = await execute('SELECT code_hash, expires_at, created_at FROM password_resets');
    expect(row.code_hash).not.toContain(code);
    expect(row.code_hash).toHaveLength(64);
    const minutes = (new Date(row.expires_at) - new Date(row.created_at)) / 60000;
    expect(Math.round(minutes)).toBe(60);
  });

  it('resets with the code, revokes every session and audits it', async () => {
    const { accessToken } = await createSession(user);
    await forgot();
    const code = await codeFromMail();

    const res = await reset(code);
    expect(res.status).toBe(204);
    expect((await request(app).get('/api/v1/me').set(bearer(accessToken))).status).toBe(401);
    expect((await login('Clave1234')).status).toBe(401);
    expect((await login('NuevaClave99')).status).toBe(200);
    expect((await reset(code)).status).toBe(422);

    const audit = await execute("SELECT user_id FROM audit_logs WHERE action = 'password.reset'");
    expect(audit).toEqual([{ user_id: user.id }]);
  });

  it('rejects an expired code', async () => {
    await forgot();
    const code = await codeFromMail();
    await execute('UPDATE password_resets SET expires_at = ?', [new Date(Date.now() - 1000)]);
    expect((await reset(code)).status).toBe(422);
  });

  it('allows at most 5 attempts', async () => {
    await forgot();
    const code = await codeFromMail();
    for (let i = 0; i < 5; i += 1) {
      const res = await reset(wrongCode(code));
      expect(res.status).toBe(422);
      expect(res.body.error.code).toBe('BUSINESS_RULE');
    }
    expect((await reset(code)).status).toBe(422);
    expect((await login('Clave1234')).status).toBe(200);
  });

  it('a new request invalidates the previous code', async () => {
    await forgot();
    const first = await codeFromMail(1);
    await forgot();
    const second = await codeFromMail(2);
    if (first !== second) expect((await reset(first)).status).toBe(422);
    expect((await reset(second)).status).toBe(204);
  });

  it('validates the code format and the new password', async () => {
    const res = await reset('12ab', 'corta');
    expect(res.status).toBe(400);
    expect(res.body.error.fields).toHaveProperty('code');
    expect(res.body.error.fields).toHaveProperty('newPassword');
  });
});
