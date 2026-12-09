// Inserts used only by scripts/seed.js (demo data). Every statement runs on the seed's
// transaction connection.
import { execute } from '../config/db.js';
import { toGeoJsonText } from '../utils/geo.js';

// Children before parents so foreign keys never block the cleanup.
const DELETE_STATEMENTS = [
  'DELETE FROM audit_logs',
  'DELETE FROM notification_logs',
  'DELETE FROM colonia_visits',
  'DELETE FROM driver_shifts',
  'DELETE FROM driver_reports',
  'DELETE FROM route_runs',
  'DELETE FROM route_assignments',
  'DELETE FROM truck_positions',
  'DELETE FROM gps_devices',
  'DELETE FROM trucks',
  'DELETE FROM addresses',
  'DELETE FROM route_schedules',
  'DELETE FROM route_colonias',
  'DELETE FROM routes',
  'DELETE FROM colonias',
  'DELETE FROM push_tokens',
  'DELETE FROM password_resets',
  'DELETE FROM sessions',
  'DELETE FROM users',
  'DELETE FROM faqs',
  'DELETE FROM contact_info',
  'DELETE FROM app_settings',
];

export async function deleteAll(conn) {
  for (const statement of DELETE_STATEMENTS) await execute(statement, [], conn);
}

const insertId = (result) => Number(result.insertId);

export async function insertColonia(conn, { name, zone, centroid }) {
  const result = await execute(
    `INSERT INTO colonias (name, zone, centroid)
     VALUES (?, ST_GeomFromGeoJSON(?), ST_GeomFromGeoJSON(?))`,
    [name, toGeoJsonText(zone), toGeoJsonText(centroid)],
    conn,
  );
  return insertId(result);
}

export async function insertRoute(conn, { name, path, pathLengthM }) {
  const result = await execute(
    'INSERT INTO routes (name, path, path_length_m) VALUES (?, ST_GeomFromGeoJSON(?), ?)',
    [name, toGeoJsonText(path), pathLengthM],
    conn,
  );
  return insertId(result);
}

export async function insertRouteColonia(conn, row) {
  await execute(
    `INSERT INTO route_colonias (route_id, colonia_id, position, entry_progress_m, exit_progress_m)
     VALUES (?, ?, ?, ?, ?)`,
    [row.routeId, row.coloniaId, row.position, row.entryProgressM, row.exitProgressM],
    conn,
  );
}

export async function insertSchedule(conn, { routeId, weekday, startTime, endTime }) {
  const result = await execute(
    'INSERT INTO route_schedules (route_id, weekday, start_time, end_time) VALUES (?, ?, ?, ?)',
    [routeId, weekday, startTime, endTime],
    conn,
  );
  return insertId(result);
}

export async function insertTruck(conn, { economicNumber, plates }) {
  const result = await execute(
    "INSERT INTO trucks (economic_number, plates, status) VALUES (?, ?, 'active')",
    [economicNumber, plates],
    conn,
  );
  return insertId(result);
}

export async function insertDevice(conn, { truckId, deviceUid, keyHash }) {
  await execute(
    'INSERT INTO gps_devices (truck_id, device_uid, key_hash, key_rotated_at) VALUES (?, ?, ?, ?)',
    [truckId, deviceUid, keyHash, new Date()],
    conn,
  );
}

export async function insertAssignment(conn, { routeId, truckId, driverId, assignedBy }) {
  await execute(
    `INSERT INTO route_assignments (route_id, truck_id, driver_id, assigned_at, assigned_by)
     VALUES (?, ?, ?, ?, ?)`,
    [routeId, truckId, driverId, new Date(), assignedBy],
    conn,
  );
}

export async function insertShift(conn, { driverId, routeScheduleId, truckId }) {
  await execute(
    'INSERT INTO driver_shifts (driver_id, route_schedule_id, truck_id) VALUES (?, ?, ?)',
    [driverId, routeScheduleId, truckId],
    conn,
  );
}

export async function insertAddress(conn, { userId, addressText, coloniaId, location }) {
  await execute(
    `INSERT INTO addresses (user_id, address_text, colonia_id, location)
     VALUES (?, ?, ?, ST_GeomFromGeoJSON(?))`,
    [userId, addressText, coloniaId, toGeoJsonText(location)],
    conn,
  );
}

export async function insertFaq(conn, { question, answer, position }) {
  await execute(
    'INSERT INTO faqs (question, answer, position, is_published) VALUES (?, ?, ?, 1)',
    [question, answer, position],
    conn,
  );
}

export async function insertContact(conn, { phone, email, officeHours }) {
  await execute(
    'INSERT INTO contact_info (id, phone, email, office_hours) VALUES (1, ?, ?, ?)',
    [phone, email, officeHours],
    conn,
  );
}

export async function insertSetting(conn, key, value) {
  await execute(
    'INSERT INTO app_settings (setting_key, setting_value) VALUES (?, ?)',
    [key, value],
    conn,
  );
}

/** demo:reset — today's positions, visits and notices of one truck, and its last position. */
export async function resetTruckDay(conn, { truckId, serviceDate, since }) {
  await execute(
    `DELETE FROM notification_logs
     WHERE service_date = ? AND colonia_id IN (
       SELECT rc.colonia_id FROM route_colonias rc
       JOIN route_assignments a ON a.route_id = rc.route_id
       WHERE a.active_truck_id = ?)`,
    [serviceDate, truckId],
    conn,
  );
  await execute(
    'DELETE FROM colonia_visits WHERE truck_id = ? AND service_date = ?',
    [truckId, serviceDate],
    conn,
  );
  await execute(
    'DELETE FROM truck_positions WHERE truck_id = ? AND recorded_at >= ?',
    [truckId, since],
    conn,
  );
  await execute(
    `UPDATE trucks SET last_lat = NULL, last_lng = NULL, last_recorded_at = NULL,
       last_received_at = NULL, last_speed_kmh = NULL
     WHERE id = ?`,
    [truckId],
    conn,
  );
}

/**
 * Accounts that are not demo accounts (any email outside DEMO_EMAIL_DOMAIN), ignoring deleted
 * ones. The development scripts refuse to run when there are any (scripts/lib/devGuard.js).
 */
export async function countRealAccounts(demoDomain) {
  const rows = await execute(
    "SELECT COUNT(*) AS n FROM users WHERE status <> 'deleted' AND email NOT LIKE ?",
    [`%@${demoDomain}`],
  );
  return Number(rows[0].n);
}
