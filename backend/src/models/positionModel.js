import { execute } from '../config/db.js';

/** Inserts the positions of one request (inside its transaction) and returns them with ids. */
export async function insertBatch(conn, rows) {
  const saved = [];
  for (const row of rows) {
    const result = await execute(
      `INSERT INTO truck_positions
         (truck_id, recorded_at, received_at, lat, lng, speed_kmh, heading, source)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        row.truckId,
        row.recordedAt,
        row.receivedAt,
        row.lat,
        row.lng,
        row.speedKmh ?? null,
        row.heading ?? null,
        row.source ?? 'device',
      ],
      conn,
    );
    saved.push({ ...row, id: Number(result.insertId) });
  }
  return saved;
}

/** Stores the route and progress computed by the ETA stage. */
export async function setProgress(positionId, routeId, progressM) {
  await execute('UPDATE truck_positions SET route_id = ?, progress_m = ? WHERE id = ?', [
    routeId,
    Math.round(progressM),
    positionId,
  ]);
}

/** Deletes up to `limit` positions older than `before`; returns how many were deleted. */
export async function deleteOlderThan(before, limit) {
  // mysql2 prepared statements need LIMIT as a string.
  const result = await execute('DELETE FROM truck_positions WHERE recorded_at < ? LIMIT ?', [
    before,
    String(limit),
  ]);
  return result.affectedRows;
}
