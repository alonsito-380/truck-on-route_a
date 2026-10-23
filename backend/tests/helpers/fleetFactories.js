import { execute, withTransaction } from '../../src/config/db.js';
import * as seedModel from '../../src/models/demoSeedModel.js';
import { generateKey, hashKey } from '../../src/services/gps/deviceKeyService.js';
import { polygonCentroid } from '../../src/utils/geo.js';

let sequence = 0;

/** Truck with an enabled GPS device; returns { truckId, deviceUid, key }. */
export async function createTruckWithDevice({ status = 'active', deviceEnabled = true } = {}) {
  sequence += 1;
  const key = generateKey();
  const deviceUid = `TEST-${sequence}`;
  const truckId = await withTransaction(async (conn) => {
    const id = await seedModel.insertTruck(conn, {
      economicNumber: `T-${sequence}`,
      plates: `TEST-${sequence}`,
    });
    await seedModel.insertDevice(conn, { truckId: id, deviceUid, keyHash: hashKey(key) });
    return id;
  });
  if (status !== 'active')
    await execute('UPDATE trucks SET status = ? WHERE id = ?', [status, truckId]);
  if (!deviceEnabled)
    await execute('UPDATE gps_devices SET is_enabled = 0 WHERE truck_id = ?', [truckId]);
  return { truckId, deviceUid, key };
}

export function box(west, south, east, north) {
  return {
    type: 'Polygon',
    coordinates: [
      [
        [west, south],
        [east, south],
        [east, north],
        [west, north],
        [west, south],
      ],
    ],
  };
}

export function createColonia(conn, name, zone) {
  return seedModel.insertColonia(conn, { name, zone, centroid: polygonCentroid(zone) });
}

export async function findTruckRow(truckId) {
  const rows = await execute(
    'SELECT last_lat, last_lng, last_recorded_at, last_received_at FROM trucks WHERE id = ?',
    [truckId],
  );
  return rows[0];
}

export async function countPositions(truckId) {
  const rows = await execute('SELECT COUNT(*) AS total FROM truck_positions WHERE truck_id = ?', [
    truckId,
  ]);
  return Number(rows[0].total);
}
