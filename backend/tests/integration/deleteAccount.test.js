import { access } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { app } from '../../src/app.js';
import { env } from '../../src/config/env.js';
import { execute } from '../../src/config/db.js';
import { setIo } from '../../src/sockets/emitters.js';
import { TEST_PASSWORD, bearer, createSession, createUser } from '../helpers/factories.js';
import { createRouteWithColonias } from '../helpers/fleetFactories.js';
import { resetTestDb, setupTestDb, teardownTestDb } from '../helpers/testDb.js';

const fakeIo = {
  to: () => ({ emit: () => {} }),
  in: () => ({ fetchSockets: async () => [], disconnectSockets: () => {} }),
};

const count = async (sql, params) => Number((await execute(sql, params))[0].total);
const exists = (file) =>
  access(file).then(
    () => true,
    () => false,
  );

describe('DELETE /api/v1/me (FR-056)', () => {
  let user;
  let auth;

  beforeAll(setupTestDb);
  beforeEach(async () => {
    await resetTestDb();
    setIo(fakeIo);
    user = await createUser({ email: 'borrar@test.local' });
    const session = await createSession(user);
    auth = bearer(session.accessToken);
  });
  afterEach(() => setIo(null));
  afterAll(teardownTestDb);

  it('answers 422 to a wrong password and keeps the account', async () => {
    const res = await request(app).delete('/api/v1/me').set(auth).send({ password: 'Otra1234' });
    expect(res.status).toBe(422);
    expect((await request(app).get('/api/v1/me').set(auth)).status).toBe(200);
  });

  it('anonymizes the user, removes their data and keeps the logs', async () => {
    const { coloniaIds } = await createRouteWithColonias();
    await request(app)
      .put('/api/v1/me/address')
      .set(auth)
      .send({ addressText: 'Calle 1', location: { type: 'Point', coordinates: [-98.997, 19] } });
    const image = await sharp({
      create: { width: 64, height: 64, channels: 3, background: '#ffffff' },
    })
      .png()
      .toBuffer();
    await request(app)
      .put('/api/v1/me/photo')
      .set(auth)
      .attach('photo', image, { filename: 'f.png', contentType: 'image/png' });
    await request(app)
      .post('/api/v1/me/pushTokens')
      .set(auth)
      .send({ expoPushToken: 'ExponentPushToken[abc]' });
    await execute(
      `INSERT INTO notification_logs (user_id, colonia_id, type, service_date, sent_at)
       VALUES (?, ?, 'eta_10min', CURDATE(), NOW())`,
      [user.id, coloniaIds.centro],
    );
    const [{ photo_path: photoPath }] = await execute('SELECT photo_path FROM users WHERE id = ?', [
      user.id,
    ]);
    const photoFile = path.resolve(env.UPLOADS_DIR, photoPath);
    expect(await exists(photoFile)).toBe(true);
    const auditBefore = await count('SELECT COUNT(*) AS total FROM audit_logs');

    const res = await request(app).delete('/api/v1/me').set(auth).send({ password: TEST_PASSWORD });
    expect(res.status).toBe(204);

    const [row] = await execute(
      `SELECT status, full_name, phone, email, password_hash, photo_path FROM users WHERE id = ?`,
      [user.id],
    );
    expect(row).toEqual({
      status: 'deleted',
      full_name: null,
      phone: null,
      email: null,
      password_hash: null,
      photo_path: null,
    });
    for (const table of ['addresses', 'push_tokens', 'sessions']) {
      expect(
        await count(`SELECT COUNT(*) AS total FROM ${table} WHERE user_id = ?`, [user.id]),
      ).toBe(0);
    }
    expect(await exists(photoFile)).toBe(false);

    // Notices stay, without saying to whom; the audit keeps every row plus account.delete.
    expect(await count('SELECT COUNT(*) AS total FROM notification_logs')).toBe(1);
    expect(
      await count('SELECT COUNT(*) AS total FROM notification_logs WHERE user_id IS NULL'),
    ).toBe(1);
    expect(await count('SELECT COUNT(*) AS total FROM audit_logs')).toBe(auditBefore + 1);
    const [audit] = await execute(
      "SELECT user_id, details FROM audit_logs WHERE action = 'account.delete'",
    );
    expect(Number(audit.user_id)).toBe(user.id);
    expect(JSON.stringify(audit.details)).not.toContain('borrar@test.local');
  });

  it('cannot log in afterwards and the same email can sign up again', async () => {
    await request(app).delete('/api/v1/me').set(auth).send({ password: TEST_PASSWORD });
    expect((await request(app).get('/api/v1/me').set(auth)).status).toBe(401);

    const login = await request(app).post('/api/v1/auth/login').send({
      email: 'borrar@test.local',
      password: TEST_PASSWORD,
      client: 'mobile',
      deviceLabel: 'X',
    });
    expect(login.status).toBe(401);

    const notice = await request(app).get('/api/v1/privacyNotice');
    const register = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Nueva Persona',
      phone: '5512345678',
      email: 'borrar@test.local',
      password: 'Clave1234',
      privacyAccepted: true,
      privacyVersion: notice.body.version,
      deviceLabel: 'Pruebas',
    });
    expect(register.status).toBe(201);
  });
});
