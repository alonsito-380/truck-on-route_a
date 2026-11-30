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
    'SELECT last_lat, last_lng, last_recorded_at, last_received_at, last_speed_kmh FROM trucks WHERE id = ?',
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

/**
 * Route of ~1.05 km going east through two colonias ("Centro" then "La Loma"), scheduled every
 * day. Returns { routeId, coloniaIds: { centro, loma } }. A second route in the same test needs a
 * coloniaSuffix, since colonia names are unique.
 */
export async function createRouteWithColonias({ name = 'Ruta Prueba', coloniaSuffix = '' } = {}) {
  const { computeColoniaSpan, lengthMeters } =
    await import('../../src/services/eta/routeGeometry.js');
  const path = {
    type: 'LineString',
    coordinates: [
      [-99.0, 19.0],
      [-98.99, 19.0],
    ],
  };
  const zones = {
    centro: box(-98.998, 18.999, -98.996, 19.001),
    loma: box(-98.994, 18.999, -98.992, 19.001),
  };
  return withTransaction(async (conn) => {
    const coloniaIds = {
      centro: await createColonia(conn, `Centro${coloniaSuffix}`, zones.centro),
      loma: await createColonia(conn, `La Loma${coloniaSuffix}`, zones.loma),
    };
    const routeId = await seedModel.insertRoute(conn, {
      name,
      path,
      pathLengthM: Math.round(lengthMeters(path)),
    });
    let position = 1;
    for (const key of ['centro', 'loma']) {
      const span = computeColoniaSpan(path, zones[key]);
      await seedModel.insertRouteColonia(conn, {
        routeId,
        coloniaId: coloniaIds[key],
        position,
        ...span,
      });
      position += 1;
    }
    for (let weekday = 1; weekday <= 7; weekday += 1) {
      await seedModel.insertSchedule(conn, {
        routeId,
        weekday,
        startTime: '00:00',
        endTime: '23:59',
      });
    }
    return { routeId, coloniaIds, path };
  });
}

export function assignTruck({ routeId, truckId, driverId }) {
  return withTransaction((conn) =>
    seedModel.insertAssignment(conn, { routeId, truckId, driverId, assignedBy: null }),
  );
}
