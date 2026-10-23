import { execute } from '../config/db.js';

function toTruck(row) {
  if (!row) return null;
  return {
    id: Number(row.id),
    economicNumber: row.economic_number,
    plates: row.plates,
    status: row.status,
    lastLat: row.last_lat,
    lastLng: row.last_lng,
    lastRecordedAt: row.last_recorded_at,
    lastReceivedAt: row.last_received_at,
    lastSpeedKmh: row.last_speed_kmh,
    activeRouteId: row.active_route_id ? Number(row.active_route_id) : null,
  };
}

export async function findById(id) {
  const rows = await execute(
    `SELECT id, economic_number, plates, status, last_lat, last_lng, last_recorded_at,
            last_received_at, last_speed_kmh
     FROM trucks WHERE id = ? LIMIT 1`,
    [id],
  );
  return toTruck(rows[0]);
}

export async function findByEconomicNumber(economicNumber) {
  const rows = await execute(
    `SELECT id, economic_number, plates, status, last_lat, last_lng, last_recorded_at,
            last_received_at, last_speed_kmh
     FROM trucks WHERE economic_number = ? LIMIT 1`,
    [economicNumber],
  );
  return toTruck(rows[0]);
}

/**
 * Stores the latest position only if it is newer than the current one, so positions that arrive
 * out of order never move the truck back. Returns true when it updated.
 */
export async function updateLastPositionIfNewer(truckId, position, receivedAt, conn) {
  const result = await execute(
    `UPDATE trucks
     SET last_lat = ?, last_lng = ?, last_recorded_at = ?, last_received_at = ?, last_speed_kmh = ?
     WHERE id = ? AND (last_recorded_at IS NULL OR last_recorded_at < ?)`,
    [
      position.lat,
      position.lng,
      position.recordedAt,
      receivedAt,
      position.speedKmh ?? null,
      truckId,
      position.recordedAt,
    ],
    conn,
  );
  return result.affectedRows === 1;
}

/** Every truck that is not retired, with the route of its current assignment (if any). */
export async function listForSignalCheck() {
  const rows = await execute(
    `SELECT t.id, t.economic_number, t.plates, t.status, t.last_lat, t.last_lng,
            t.last_recorded_at, t.last_received_at, t.last_speed_kmh,
            a.route_id AS active_route_id
     FROM trucks t
     LEFT JOIN route_assignments a ON a.active_truck_id = t.id
     WHERE t.status <> 'retired'`,
  );
  return rows.map(toTruck);
}
