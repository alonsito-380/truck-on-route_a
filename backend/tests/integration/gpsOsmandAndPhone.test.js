import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { app } from '../../src/app.js';
import { execute } from '../../src/config/db.js';
import { bearer, createSession, createUser } from '../helpers/factories.js';
import {
  assignTruck,
  countPositions,
  createRouteWithColonias,
  createTruckWithDevice,
  findTruckRow,
} from '../helpers/fleetFactories.js';
import { resetTestDb, setupTestDb, teardownTestDb } from '../helpers/testDb.js';

const unixSecondsAgo = (s) => Math.floor(Date.now() / 1000) - s;
const isoSecondsAgo = (s) => new Date(Date.now() - s * 1000).toISOString();

describe('GPS ingest: OsmAnd, duplicates and the driver phone backup', () => {
  beforeAll(setupTestDb);
  beforeEach(resetTestDb);
  afterAll(teardownTestDb);

  it('accepts an OsmAnd GET with the key in the path (Traccar Client)', async () => {
    const device = await createTruckWithDevice();
    const res = await request(app)
      .get(`/api/v1/gps/osmand/${device.key}`)
      .query({
        id: device.deviceUid,
        lat: 20.1767,
        lon: -98.0525,
        timestamp: unixSecondsAgo(5),
        speed: 10,
        bearing: 90.4,
      });
    expect(res.status).toBe(200);
    expect(res.text).toBe('OK');
    const truck = await findTruckRow(device.truckId);
    expect(Number(truck.last_lat)).toBeCloseTo(20.1767, 6);
    expect(Number(truck.last_speed_kmh)).toBeCloseTo(18.5, 1);
  });

  it('accepts an OsmAnd POST form and the JSON of Traccar Client 9', async () => {
    const device = await createTruckWithDevice();
    const form = await request(app)
      .post('/api/v1/gps/osmand')
      .type('form')
      .send({
        id: device.deviceUid,
        key: device.key,
        lat: '20.17',
        lon: '-98.05',
        timestamp: isoSecondsAgo(20),
      });
    expect(form.status).toBe(200);
    const json = await request(app)
      .post('/api/v1/gps/osmand')
      .set('X-Device-Key', device.key)
      .send({
        device_id: device.deviceUid,
        location: {
          timestamp: isoSecondsAgo(10),
          coords: { latitude: 20.18, longitude: -98.06, speed: 5, heading: 180 },
        },
      });
    expect(json.status).toBe(200);
    expect(await countPositions(device.truckId)).toBe(2);
  });

  it('rejects OsmAnd requests without a valid key and invalid coordinates', async () => {
    const device = await createTruckWithDevice();
    const noKey = await request(app)
      .get('/api/v1/gps/osmand')
      .query({ id: device.deviceUid, lat: 20.1, lon: -98 });
    expect(noKey.status).toBe(401);
    const badLat = await request(app)
      .get(`/api/v1/gps/osmand/${device.key}`)
      .query({ id: device.deviceUid, lat: 'abc', lon: -98 });
    expect(badLat.status).toBe(400);
    expect(await countPositions(device.truckId)).toBe(0);
  });

  it('does not store the same position twice', async () => {
    const device = await createTruckWithDevice();
    const body = { lat: 20.1, lng: -98, recordedAt: isoSecondsAgo(30) };
    const send = () =>
      request(app)
        .post('/api/v1/gps/positions')
        .set('X-Device-Id', device.deviceUid)
        .set('X-Device-Key', device.key)
        .send({ positions: [body, body] });
    const first = await send();
    expect(first.body).toEqual({ accepted: 1, ignoredStale: 0, duplicates: 1 });
    const again = await send();
    expect(again.body.accepted).toBe(0);
    expect(await countPositions(device.truckId)).toBe(1);
  });

  it('uses the driver phone only while the truck GPS is silent', async () => {
    const device = await createTruckWithDevice();
    const { routeId } = await createRouteWithColonias();
    const driver = await createUser({ role: 'driver' });
    await assignTruck({ routeId, truckId: device.truckId, driverId: driver.id });
    const { accessToken } = await createSession(driver);
    const sendPhone = (s) =>
      request(app)
        .post('/api/v1/driver/me/positions')
        .set(bearer(accessToken))
        .send({ lat: 19.0, lng: -98.995, recordedAt: isoSecondsAgo(s) });

    const silent = await sendPhone(10);
    expect(silent.status).toBe(202);
    expect(silent.body).toEqual({ accepted: 1, usedDevice: false });
    const [row] = await execute('SELECT source FROM truck_positions WHERE truck_id = ?', [
      device.truckId,
    ]);
    expect(row.source).toBe('phone');

    await execute('UPDATE gps_devices SET last_seen_at = ? WHERE truck_id = ?', [
      new Date(),
      device.truckId,
    ]);
    const deviceActive = await sendPhone(5);
    expect(deviceActive.body).toEqual({ accepted: 0, usedDevice: true });
    expect(await countPositions(device.truckId)).toBe(1);
  });

  it('refuses phone positions from a driver without an assignment, and from citizens', async () => {
    const driver = await createUser({ role: 'driver' });
    const citizen = await createUser();
    const body = { lat: 19, lng: -99, recordedAt: isoSecondsAgo(5) };
    const driverRes = await request(app)
      .post('/api/v1/driver/me/positions')
      .set(bearer((await createSession(driver)).accessToken))
      .send(body);
    expect(driverRes.status).toBe(409);
    const citizenRes = await request(app)
      .post('/api/v1/driver/me/positions')
      .set(bearer((await createSession(citizen)).accessToken))
      .send(body);
    expect(citizenRes.status).toBe(403);
  });
});
