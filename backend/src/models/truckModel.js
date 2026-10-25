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

// Admin listing: truck, its GPS device and the route/driver of its current assignment.
const ADMIN_SELECT = `
  SELECT t.id, t.economic_number, t.plates, t.status, t.last_lat, t.last_lng,
         t.last_recorded_at, t.last_received_at, t.last_speed_kmh, t.created_at,
         d.device_uid, d.is_enabled, d.key_rotated_at, d.last_seen_at,
         a.route_id AS active_route_id, r.name AS route_name, a.driver_id, u.full_name AS driver_name
  FROM trucks t
  LEFT JOIN gps_devices d ON d.truck_id = t.id
  LEFT JOIN route_assignments a ON a.active_truck_id = t.id
  LEFT JOIN routes r ON r.id = a.route_id
  LEFT JOIN users u ON u.id = a.driver_id`;

function toAdminTruck(row) {
  if (!row) return null;
  return {
    ...toTruck(row),
    createdAt: row.created_at,
    device: row.device_uid
      ? {
          deviceUid: row.device_uid,
          isEnabled: Boolean(row.is_enabled),
          keyRotatedAt: row.key_rotated_at,
          lastSeenAt: row.last_seen_at,
        }
      : null,
    route: row.active_route_id ? { id: Number(row.active_route_id), name: row.route_name } : null,
    driver: row.driver_id ? { id: Number(row.driver_id), fullName: row.driver_name } : null,
  };
}

/** Every truck that was not retired, for the panel (the GPS key hash is never selected). */
export async function list() {
  const rows = await execute(
    ADMIN_SELECT + " WHERE t.status <> 'retired' ORDER BY t.economic_number",
  );
  return rows.map(toAdminTruck);
}

export async function findAdminById(id) {
  const rows = await execute(ADMIN_SELECT + ' WHERE t.id = ? LIMIT 1', [id]);
  return toAdminTruck(rows[0]);
}

/** Trucks shown on the monitor map, with their last position and current route. */
export const listForMonitor = list;

export async function insert(conn, { economicNumber, plates, status }) {
  const result = await execute(
    'INSERT INTO trucks (economic_number, plates, status) VALUES (?, ?, ?)',
    [economicNumber, plates, status],
    conn,
  );
  return Number(result.insertId);
}

/** Updates only the fields that are provided. */
export async function update(conn, id, { economicNumber, plates, status }) {
  await execute(
    `UPDATE trucks SET
       economic_number = COALESCE(?, economic_number),
       plates = COALESCE(?, plates),
       status = COALESCE(?, status)
     WHERE id = ?`,
    [economicNumber ?? null, plates ?? null, status ?? null, id],
    conn,
  );
}

/** Baja (FR-047): the row stays for history, and the GPS gets 403 TRUCK_RETIRED from now on. */
export async function retire(conn, id) {
  await execute("UPDATE trucks SET status = 'retired' WHERE id = ?", [id], conn);
}

/** Locks the truck row for the rest of the transaction. */
export async function findForUpdate(conn, id) {
  const rows = await execute(
    `SELECT id, economic_number, plates, status, last_lat, last_lng, last_recorded_at,
            last_received_at, last_speed_kmh
     FROM trucks WHERE id = ? FOR UPDATE`,
    [id],
    conn,
  );
  return toTruck(rows[0]);
}
