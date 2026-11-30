import { execute } from '../config/db.js';

/** Device with the truck it belongs to, for authenticating GPS requests. */
export async function findByUidWithTruck(deviceUid) {
  const rows = await execute(
    `SELECT d.id, d.device_uid, d.key_hash, d.is_enabled, d.truck_id,
            t.economic_number, t.status AS truck_status, t.last_recorded_at, t.last_received_at
     FROM gps_devices d
     JOIN trucks t ON t.id = d.truck_id
     WHERE d.device_uid = ?
     LIMIT 1`,
    [deviceUid],
  );
  const row = rows[0];
  if (!row) return null;
  return {
    id: Number(row.id),
    deviceUid: row.device_uid,
    keyHash: row.key_hash,
    isEnabled: Boolean(row.is_enabled),
    truck: {
      id: Number(row.truck_id),
      economicNumber: row.economic_number,
      status: row.truck_status,
      lastRecordedAt: row.last_recorded_at,
      lastReceivedAt: row.last_received_at,
    },
  };
}

export async function findByTruck(truckId) {
  const rows = await execute(
    'SELECT id, device_uid, is_enabled, last_seen_at FROM gps_devices WHERE truck_id = ? LIMIT 1',
    [truckId],
  );
  const row = rows[0];
  return row
    ? {
        id: Number(row.id),
        deviceUid: row.device_uid,
        isEnabled: Boolean(row.is_enabled),
        lastSeenAt: row.last_seen_at ?? null,
      }
    : null;
}

export async function touchLastSeen(deviceId, at, conn) {
  await execute('UPDATE gps_devices SET last_seen_at = ? WHERE id = ?', [at, deviceId], conn);
}

export async function insert(conn, { truckId, deviceUid, keyHash }) {
  await execute(
    'INSERT INTO gps_devices (truck_id, device_uid, key_hash, key_rotated_at) VALUES (?, ?, ?, ?)',
    [truckId, deviceUid, keyHash, new Date()],
    conn,
  );
}

/** New key for the truck's device: the previous key stops working at once. */
export async function updateKey(conn, truckId, keyHash) {
  const result = await execute(
    'UPDATE gps_devices SET key_hash = ?, key_rotated_at = ? WHERE truck_id = ?',
    [keyHash, new Date(), truckId],
    conn,
  );
  return result.affectedRows === 1;
}

export async function update(conn, truckId, { deviceUid, isEnabled }) {
  const result = await execute(
    `UPDATE gps_devices SET
       device_uid = COALESCE(?, device_uid),
       is_enabled = COALESCE(?, is_enabled)
     WHERE truck_id = ?`,
    [deviceUid ?? null, isEnabled === undefined ? null : Number(isEnabled), truckId],
    conn,
  );
  return result.affectedRows === 1;
}
