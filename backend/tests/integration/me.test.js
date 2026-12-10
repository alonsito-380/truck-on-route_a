import sharp from 'sharp';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { app } from '../../src/app.js';
import { execute } from '../../src/config/db.js';
import { setIo } from '../../src/sockets/emitters.js';
import { TEST_PASSWORD, bearer, createSession, createUser } from '../helpers/factories.js';
import { createRouteWithColonias } from '../helpers/fleetFactories.js';
import { resetTestDb, setupTestDb, teardownTestDb } from '../helpers/testDb.js';

function fakeIo(events) {
  return {
    to: (room) => ({ emit: (event, payload) => events.push({ room, event, payload }) }),
    in: () => ({ fetchSockets: async () => [], disconnectSockets: () => {} }),
  };
}

const png = () =>
  sharp({ create: { width: 900, height: 600, channels: 3, background: '#0B6E35' } })
    .png()
    .toBuffer();

describe('/api/v1/me', () => {
  let user;
  let session;
  let auth;
  let events;

  beforeAll(setupTestDb);
  beforeEach(async () => {
    await resetTestDb();
    events = [];
    setIo(fakeIo(events));
    user = await createUser();
    session = await createSession(user);
    auth = bearer(session.accessToken);
  });
  afterEach(() => setIo(null));
  afterAll(teardownTestDb);

  it('updates name, phone and email', async () => {
    const res = await request(app)
      .patch('/api/v1/me')
      .set(auth)
      .send({ fullName: 'Ana López', phone: '55 8765 4321', email: 'ANA@test.local' });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      fullName: 'Ana López',
      phone: '+525587654321',
      email: 'ana@test.local',
    });
  });

  it('answers 422 to a wrong current password and audits a correct change', async () => {
    const wrong = await request(app)
      .put('/api/v1/me/password')
      .set(auth)
      .send({ currentPassword: 'Otra1234', newPassword: 'Nueva1234' });
    expect(wrong.status).toBe(422);
    expect(wrong.body.error.fields.currentPassword).toBeDefined();

    const ok = await request(app)
      .put('/api/v1/me/password')
      .set(auth)
      .send({ currentPassword: TEST_PASSWORD, newPassword: 'Nueva1234' });
    expect(ok.status).toBe(204);
    const audit = await execute(
      "SELECT user_id, details FROM audit_logs WHERE action = 'password.change'",
    );
    expect(audit).toHaveLength(1);
    expect(Number(audit[0].user_id)).toBe(user.id);

    const login = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: user.email, password: 'Nueva1234', client: 'mobile', deviceLabel: 'X' });
    expect(login.status).toBe(200);
  });

  it('answers 403 to a driver on PUT /me/address', async () => {
    const driver = await createUser({ role: 'driver' });
    const res = await request(app)
      .put('/api/v1/me/address')
      .set(bearer((await createSession(driver)).accessToken))
      .send({ addressText: 'Calle 1', location: { type: 'Point', coordinates: [-98.997, 19] } });
    expect(res.status).toBe(403);
  });

  it('detects the colonia of the address, or leaves it null', async () => {
    const { coloniaIds } = await createRouteWithColonias();
    const inside = await request(app)
      .put('/api/v1/me/address')
      .set(auth)
      .send({
        addressText: 'Calle 1 #20',
        location: { type: 'Point', coordinates: [-98.997, 19] },
      });
    expect(inside.status).toBe(200);
    expect(inside.body.address.colonia).toEqual({ id: coloniaIds.centro, name: 'Centro' });

    const outside = await request(app)
      .put('/api/v1/me/address')
      .set(auth)
      .send({ addressText: 'Rancho', location: { type: 'Point', coordinates: [-98.5, 19.5] } });
    expect(outside.body.address.colonia).toBeNull();
    expect(outside.body.address.addressText).toBe('Rancho');
    const [{ total }] = await execute('SELECT COUNT(*) AS total FROM addresses');
    expect(Number(total)).toBe(1);
  });

  it('lists the open sessions and closes another one, telling its device', async () => {
    const other = await createSession(user, 'web');
    const list = await request(app).get('/api/v1/me/sessions').set(auth);
    expect(list.body).toHaveLength(2);
    expect(list.body.find((s) => s.current).id).toBe(session.sessionId);

    const res = await request(app).delete(`/api/v1/me/sessions/${other.sessionId}`).set(auth);
    expect(res.status).toBe(204);
    expect(events).toContainEqual({
      room: `user:${user.id}`,
      event: 'session:revoked',
      payload: { sessionId: other.sessionId },
    });
    const me = await request(app).get('/api/v1/me').set(bearer(other.accessToken));
    expect(me.status).toBe(401);
    const again = await request(app).delete(`/api/v1/me/sessions/${other.sessionId}`).set(auth);
    expect(again.status).toBe(404);
  });

  it('saves the photo as a 512 px WebP and serves it', async () => {
    const res = await request(app)
      .put('/api/v1/me/photo')
      .set(auth)
      .attach('photo', await png(), { filename: 'foto.png', contentType: 'image/png' });
    expect(res.status).toBe(200);
    expect(res.body.photoUrl).toBe('/api/v1/me/photo');
    const profile = await request(app).get('/api/v1/me').set(auth);
    expect(profile.body.photoVersion).toMatch(/^[0-9a-f-]{12}$/);

    const photo = await request(app).get('/api/v1/me/photo').set(auth).buffer(true);
    expect(photo.status).toBe(200);
    expect(photo.headers['content-type']).toContain('image/webp');
    const meta = await sharp(photo.body).metadata();
    expect([meta.format, meta.width, meta.height]).toEqual(['webp', 512, 512]);
  });

  it('rejects photos over 5 MB or of a type that is not allowed', async () => {
    const big = await request(app)
      .put('/api/v1/me/photo')
      .set(auth)
      .attach('photo', Buffer.alloc(5 * 1024 * 1024 + 1), {
        filename: 'grande.jpg',
        contentType: 'image/jpeg',
      });
    expect(big.status).toBe(413);

    const text = await request(app)
      .put('/api/v1/me/photo')
      .set(auth)
      .attach('photo', Buffer.from('hola'), { filename: 'nota.txt', contentType: 'text/plain' });
    expect(text.status).toBe(415);
  });

  it('accepts a real photo whatever the phone calls its type, and explains unreadable ones', async () => {
    const jpeg = await sharp({
      create: { width: 40, height: 30, channels: 3, background: '#1b6b3a' },
    })
      .jpeg()
      .toBuffer();
    for (const contentType of ['image/jpg', 'application/octet-stream']) {
      const res = await request(app)
        .put('/api/v1/me/photo')
        .set(auth)
        .attach('photo', jpeg, { filename: 'foto', contentType });
      expect(res.status).toBe(200);
    }
    const broken = await request(app)
      .put('/api/v1/me/photo')
      .set(auth)
      .attach('photo', Buffer.from('no es una imagen'), {
        filename: 'foto.jpg',
        contentType: 'application/octet-stream',
      });
    expect(broken.status).toBe(400);
    expect(broken.body.error.fields.photo).toBe('La imagen no es válida');
  });
});
