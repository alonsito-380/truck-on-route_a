import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createRoutePlayer } from '../../scripts/simulator/routePlayer.js';
import { app } from '../../src/app.js';
import { env } from '../../src/config/env.js';
import { execute, withTransaction } from '../../src/config/db.js';
import '../../src/features.js';
import * as seedModel from '../../src/models/demoSeedModel.js';
import { clearRouteCache } from '../../src/services/eta/routeCache.js';
import * as progressTracker from '../../src/services/eta/progressTracker.js';
import * as positionPipeline from '../../src/services/gps/positionPipeline.js';
import { createUser } from '../helpers/factories.js';
import {
  assignTruck,
  createRouteWithColonias,
  createTruckWithDevice,
} from '../helpers/fleetFactories.js';
import { resetTestDb, setupTestDb, teardownTestDb } from '../helpers/testDb.js';

// Runs last in the pipeline: tells the test when every posted position was processed.
let processed = 0;
positionPipeline.use(async function countProcessed() {
  processed += 1;
});

async function waitForProcessed(count) {
  const deadline = Date.now() + 20000;
  while (processed < count) {
    if (Date.now() > deadline) throw new Error(`only ${processed}/${count} positions processed`);
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
}

/** Every position of one full pass of the simulator, starting at `start`. */
function simulatedPass(path, start) {
  const player = createRoutePlayer(path, { speedKmh: 20, intervalS: 5, stopEveryM: 0 });
  const positions = [];
  let at = start.getTime();
  for (
    let step = player.step(new Date(at));
    step.type !== 'done';
    step = player.step(new Date(at))
  ) {
    const { lat, lng, heading, speedKmh, recordedAt } = step;
    positions.push({ lat, lng, heading, speedKmh, recordedAt });
    at += 5000;
  }
  return positions;
}

async function postAll(device, positions) {
  const target = processed + positions.length;
  for (let i = 0; i < positions.length; i += 50) {
    const res = await request(app)
      .post('/api/v1/gps/positions')
      .set({ 'X-Device-Id': device.deviceUid, 'X-Device-Key': device.key })
      .send({ positions: positions.slice(i, i + 50) });
    expect(res.status).toBe(202);
  }
  await waitForProcessed(target);
}

async function citizenAt(coloniaId, options = {}) {
  const user = await createUser(options);
  await withTransaction((conn) =>
    seedModel.insertAddress(conn, {
      userId: user.id,
      addressText: 'Calle 1',
      coloniaId,
      location: { type: 'Point', coordinates: [-98.993, 19.0] },
    }),
  );
  return user;
}

async function logsByUser() {
  // An ENUM sorts by its declared order: eta_10min first.
  const rows = await execute('SELECT user_id, type FROM notification_logs ORDER BY user_id, type');
  const byUser = new Map();
  for (const row of rows) {
    const id = Number(row.user_id);
    byUser.set(id, [...(byUser.get(id) ?? []), row.type]);
  }
  return byUser;
}

describe('arrival notifications (PUSH_DRIVER=log)', () => {
  beforeAll(setupTestDb);
  beforeEach(async () => {
    await resetTestDb();
    clearRouteCache();
    progressTracker.resetAll();
  });
  afterAll(teardownTestDb);

  it('runs with the log driver', () => {
    expect(env.PUSH_DRIVER).toBe('log');
  });

  it('two full simulator passes leave exactly 2 notices per citizen', async () => {
    const { routeId, coloniaIds, path } = await createRouteWithColonias();
    const device = await createTruckWithDevice();
    const driver = await createUser({ role: 'driver' });
    await assignTruck({ routeId, truckId: device.truckId, driverId: driver.id });

    const loma = await citizenAt(coloniaIds.loma);
    const centro = await citizenAt(coloniaIds.centro);
    const muted = await citizenAt(coloniaIds.loma);
    await execute('UPDATE users SET notifications_enabled = 0 WHERE id = ?', [muted.id]);
    const disabled = await citizenAt(coloniaIds.loma, { status: 'disabled' });

    const first = simulatedPass(path, new Date(Date.now() - 20 * 60 * 1000));
    const lastFirst = new Date(first[first.length - 1].recordedAt).getTime();
    const second = simulatedPass(path, new Date(lastFirst + 5000));
    expect(new Date(second[second.length - 1].recordedAt).getTime()).toBeLessThan(Date.now());

    await postAll(device, first);
    const afterFirst = await logsByUser();
    expect(afterFirst.get(loma.id)).toEqual(['eta_10min', 'entered_colonia']);
    expect(afterFirst.get(centro.id)).toEqual(['eta_10min', 'entered_colonia']);
    expect(afterFirst.has(muted.id)).toBe(false);
    expect(afterFirst.has(disabled.id)).toBe(false);

    await postAll(device, second);
    const [{ total }] = await execute('SELECT COUNT(*) AS total FROM notification_logs');
    expect(Number(total)).toBe(4);
  });
});
