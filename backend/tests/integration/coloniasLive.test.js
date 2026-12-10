import http from 'node:http';
import { io as connect } from 'socket.io-client';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { app } from '../../src/app.js';
import { execute } from '../../src/config/db.js';
import '../../src/features.js';
import { clearRouteCache } from '../../src/services/eta/routeCache.js';
import * as progressTracker from '../../src/services/eta/progressTracker.js';
import { initSockets } from '../../src/sockets/index.js';
import { bearer, createSession, createUser } from '../helpers/factories.js';
import {
  assignTruck,
  createRouteWithColonias,
  createTruckWithDevice,
} from '../helpers/fleetFactories.js';
import { resetTestDb, setupTestDb, teardownTestDb } from '../helpers/testDb.js';

const secondsAgo = (s) => new Date(Date.now() - s * 1000).toISOString();

describe('colonias API and live updates', () => {
  let server;
  let baseUrl;
  let io;

  beforeAll(async () => {
    await setupTestDb();
    server = http.createServer(app);
    io = initSockets(server);
    await new Promise((resolve) => server.listen(0, resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}`;
  });

  beforeEach(async () => {
    await resetTestDb();
    clearRouteCache();
    progressTracker.resetAll();
  });

  afterAll(async () => {
    io.close();
    await new Promise((resolve) => server.close(resolve));
    await teardownTestDb();
  });

  async function citizen() {
    const user = await createUser();
    const { accessToken } = await createSession(user);
    return { user, accessToken, auth: bearer(accessToken) };
  }

  it('searches colonias without accents or capitals', async () => {
    await createRouteWithColonias();
    const { auth } = await citizen();
    const res = await request(app).get('/api/v1/colonias/search').query({ q: 'LÁ lo' }).set(auth);
    expect(res.status).toBe(200);
    expect(res.body.map((c) => c.name)).toEqual(['La Loma']);
  });

  it('finds a colonia by the start of any word, whole-name matches first', async () => {
    await createRouteWithColonias();
    const { auth } = await citizen();
    const res = await request(app).get('/api/v1/colonias/search').query({ q: 'LOMA' }).set(auth);
    expect(res.status).toBe(200);
    expect(res.body.map((c) => c.name)).toEqual(['La Loma']);
    const mid = await request(app).get('/api/v1/colonias/search').query({ q: 'oma' }).set(auth);
    expect(mid.body).toEqual([]);
  });

  it('locates the colonia of a point without storing the coordinate', async () => {
    const { coloniaIds } = await createRouteWithColonias();
    const { auth } = await citizen();
    const res = await request(app)
      .get('/api/v1/colonias/locate')
      .query({ lat: 19.0, lng: -98.997 })
      .set(auth);
    expect(res.body.colonia.id).toBe(coloniaIds.centro);
    const [{ total }] = await execute('SELECT COUNT(*) AS total FROM addresses');
    expect(Number(total)).toBe(0);
  });

  it('gives the nearest colonia when the point is outside every zone, and none when far', async () => {
    const { coloniaIds } = await createRouteWithColonias();
    const { auth } = await citizen();
    const near = await request(app)
      .get('/api/v1/colonias/locate')
      .query({ lat: 19.003, lng: -98.9925 })
      .set(auth);
    expect(near.body).toMatchObject({ colonia: { id: coloniaIds.loma }, match: 'nearest' });
    const far = await request(app)
      .get('/api/v1/colonias/locate')
      .query({ lat: 19.5, lng: -98.5 })
      .set(auth);
    expect(far.body).toEqual({ colonia: null, match: null });
  });

  it('lists every active colonia to pick one', async () => {
    await createRouteWithColonias();
    const { auth } = await citizen();
    const res = await request(app).get('/api/v1/colonias').set(auth);
    expect(res.status).toBe(200);
    expect(res.body.map((c) => c.name)).toEqual(['Centro', 'La Loma']);
  });

  it('saves only the chosen colonia as home, with its center, never the phone position', async () => {
    const { coloniaIds } = await createRouteWithColonias();
    const { auth } = await citizen();
    const res = await request(app)
      .put('/api/v1/me/colonia')
      .set(auth)
      .send({ coloniaId: coloniaIds.loma });
    expect(res.status).toBe(200);
    expect(res.body.address).toMatchObject({
      addressText: 'Colonia La Loma',
      colonia: { id: coloniaIds.loma, name: 'La Loma' },
    });
    expect(res.body.address.location.coordinates[0]).toBeCloseTo(-98.993, 3);
    const missing = await request(app).put('/api/v1/me/colonia').set(auth).send({ coloniaId: 999 });
    expect(missing.status).toBe(404);
  });

  it('returns the weekly calendar of a colonia', async () => {
    const { coloniaIds } = await createRouteWithColonias({ name: 'Ruta 3' });
    const { auth } = await citizen();
    const res = await request(app).get(`/api/v1/colonias/${coloniaIds.loma}/calendar`).set(auth);
    expect(res.status).toBe(200);
    expect(res.body.colonia).toEqual({ id: coloniaIds.loma, name: 'La Loma' });
    expect(res.body.days).toHaveLength(7);
    expect(res.body.days[0]).toMatchObject({ weekday: 1, routeName: 'Ruta 3' });
    expect(res.body.days[0].approxTime).toMatch(/^\d{2}:\d{2}$/);
  });

  it('only lets citizens use the colonia endpoints', async () => {
    const driver = await createUser({ role: 'driver' });
    const { accessToken } = await createSession(driver);
    const res = await request(app)
      .get('/api/v1/colonias/search')
      .query({ q: 'c' })
      .set(bearer(accessToken));
    expect(res.status).toBe(403);
  });

  it('is no_truck without an assignment and tracking with one', async () => {
    const { routeId, coloniaIds } = await createRouteWithColonias();
    const { auth } = await citizen();
    const empty = await request(app).get(`/api/v1/colonias/${coloniaIds.loma}/live`).set(auth);
    expect(empty.body).toEqual({ state: 'no_truck' });

    const device = await createTruckWithDevice();
    const driver = await createUser({ role: 'driver' });
    await assignTruck({ routeId, truckId: device.truckId, driverId: driver.id });
    await request(app)
      .post('/api/v1/gps/positions')
      .set({ 'X-Device-Id': device.deviceUid, 'X-Device-Key': device.key })
      .send({ lat: 19.0, lng: -99.0, recordedAt: secondsAgo(5) });

    const live = await request(app).get(`/api/v1/colonias/${coloniaIds.loma}/live`).set(auth);
    expect(live.status).toBe(200);
    expect(live.body.state).toBe('tracking');
    expect(live.body.route.id).toBe(routeId);
    expect(live.body.eta.colonia.status).toBe('approaching');
    expect(live.body.eta.colonia.etaSeconds).toBeGreaterThan(0);
  });

  it('sends truck:position to citizens subscribed to the colonia after a GPS post', async () => {
    const { routeId, coloniaIds } = await createRouteWithColonias();
    const device = await createTruckWithDevice();
    const driver = await createUser({ role: 'driver' });
    await assignTruck({ routeId, truckId: device.truckId, driverId: driver.id });
    const { accessToken } = await citizen();

    const socket = connect(baseUrl, { auth: { token: accessToken }, transports: ['websocket'] });
    try {
      const ack = await socket
        .timeout(5000)
        .emitWithAck('colonia:subscribe', { coloniaId: coloniaIds.loma });
      expect(ack).toEqual({ ok: true, routeIds: [routeId] });

      const received = new Promise((resolve) => socket.once('truck:position', resolve));
      const res = await request(app)
        .post('/api/v1/gps/positions')
        .set({ 'X-Device-Id': device.deviceUid, 'X-Device-Key': device.key })
        .send({ lat: 19.0, lng: -98.999, recordedAt: secondsAgo(2) });
      expect(res.status).toBe(202);

      const payload = await received;
      expect(payload).toMatchObject({
        truckId: device.truckId,
        routeId,
        displayStatus: 'on_route',
      });
      expect(payload.progressM).toBeGreaterThan(90);
      const loma = payload.etas.find((e) => e.coloniaId === coloniaIds.loma);
      expect(loma.status).toBe('approaching');
    } finally {
      socket.disconnect();
    }
  });

  it('rejects colonia:subscribe from users who are not citizens', async () => {
    const { coloniaIds } = await createRouteWithColonias();
    const driver = await createUser({ role: 'driver' });
    const { accessToken } = await createSession(driver);
    const socket = connect(baseUrl, { auth: { token: accessToken }, transports: ['websocket'] });
    try {
      const ack = await socket
        .timeout(5000)
        .emitWithAck('colonia:subscribe', { coloniaId: coloniaIds.loma });
      expect(ack).toEqual({ ok: false, code: 'FORBIDDEN' });
    } finally {
      socket.disconnect();
    }
  });
});
