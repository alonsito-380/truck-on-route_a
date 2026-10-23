import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { app } from '../../src/app.js';
import { countPositions, createTruckWithDevice, findTruckRow } from '../helpers/fleetFactories.js';
import { resetTestDb, setupTestDb, teardownTestDb } from '../helpers/testDb.js';

const secondsAgo = (s) => new Date(Date.now() - s * 1000).toISOString();
const position = (overrides = {}) => ({
  lat: 19.4326,
  lng: -99.1332,
  recordedAt: secondsAgo(5),
  ...overrides,
});

const post = (device, body) =>
  request(app)
    .post('/api/v1/gps/positions')
    .set('X-Device-Id', device.deviceUid)
    .set('X-Device-Key', device.key)
    .send(body);

describe('POST /api/v1/gps/positions', () => {
  beforeAll(setupTestDb);
  beforeEach(resetTestDb);
  afterAll(teardownTestDb);

  it('accepts one position and updates the last position of the truck', async () => {
    const device = await createTruckWithDevice();
    const res = await post(device, position({ speedKmh: 14.2, heading: 90 }));
    expect(res.status).toBe(202);
    expect(res.body).toEqual({ accepted: 1, ignoredStale: 0 });
    const truck = await findTruckRow(device.truckId);
    expect(Number(truck.last_lat)).toBeCloseTo(19.4326, 6);
    expect(truck.last_received_at).not.toBeNull();
  });

  it('accepts a batch of 50 positions', async () => {
    const device = await createTruckWithDevice();
    const positions = Array.from({ length: 50 }, (_, i) =>
      position({ recordedAt: secondsAgo(500 - i * 10) }),
    );
    const res = await post(device, { positions });
    expect(res.status).toBe(202);
    expect(res.body.accepted).toBe(50);
    expect(await countPositions(device.truckId)).toBe(50);
  });

  it('rejects invalid bodies with 400 and saves nothing', async () => {
    const device = await createTruckWithDevice();
    const badLat = await post(device, position({ lat: 91 }));
    expect(badLat.status).toBe(400);
    expect(badLat.body.error.code).toBe('VALIDATION_ERROR');
    const future = await post(
      device,
      position({ recordedAt: new Date(Date.now() + 2 * 60 * 1000).toISOString() }),
    );
    expect(future.status).toBe(400);
    expect(await countPositions(device.truckId)).toBe(0);
  });

  it('answers 401 to unknown devices, wrong keys and disabled devices', async () => {
    const device = await createTruckWithDevice();
    const unknown = await post({ deviceUid: 'NO-EXISTE', key: device.key }, position());
    const wrongKey = await post({ ...device, key: 'llave-incorrecta' }, position());
    const disabled = await createTruckWithDevice({ deviceEnabled: false });
    const disabledRes = await post(disabled, position());
    for (const res of [unknown, wrongKey, disabledRes]) {
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('DEVICE_UNAUTHORIZED');
    }
    expect(await countPositions(device.truckId)).toBe(0);
  });

  it('answers 403 when the truck is retired', async () => {
    const device = await createTruckWithDevice({ status: 'retired' });
    const res = await post(device, position());
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('TRUCK_RETIRED');
  });

  it('keeps an older position in history without moving the truck back', async () => {
    const device = await createTruckWithDevice();
    await post(device, position({ recordedAt: secondsAgo(10), lat: 19.5 }));
    const stale = await post(device, position({ recordedAt: secondsAgo(60), lat: 19.1 }));
    expect(stale.status).toBe(202);
    expect(stale.body).toEqual({ accepted: 1, ignoredStale: 1 });
    const truck = await findTruckRow(device.truckId);
    expect(Number(truck.last_lat)).toBeCloseTo(19.5, 6);
    expect(await countPositions(device.truckId)).toBe(2);
  });
});
