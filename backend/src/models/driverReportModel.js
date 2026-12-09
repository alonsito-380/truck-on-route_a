import { execute } from '../config/db.js';

function toReport(row) {
  if (!row) return null;
  return {
    id: Number(row.id),
    kind: row.kind,
    comment: row.comment ?? null,
    createdAt: row.created_at,
    resolvedAt: row.resolved_at ?? null,
    driver: { id: Number(row.driver_id), fullName: row.driver_name ?? null },
    truck: row.truck_id ? { id: Number(row.truck_id), economicNumber: row.economic_number } : null,
    route: row.route_id ? { id: Number(row.route_id), name: row.route_name } : null,
  };
}

const SELECT = `
  SELECT dr.id, dr.kind, dr.comment, dr.created_at, dr.resolved_at, dr.driver_id,
         u.full_name AS driver_name, dr.truck_id, t.economic_number, dr.route_id,
         r.name AS route_name
  FROM driver_reports dr
  JOIN users u ON u.id = dr.driver_id
  LEFT JOIN trucks t ON t.id = dr.truck_id
  LEFT JOIN routes r ON r.id = dr.route_id`;

export async function insert({ driverId, truckId, routeId, kind, comment }) {
  const result = await execute(
    `INSERT INTO driver_reports (driver_id, truck_id, route_id, kind, comment)
     VALUES (?, ?, ?, ?, ?)`,
    [driverId, truckId ?? null, routeId ?? null, kind, comment ?? null],
  );
  return Number(result.insertId);
}

export async function findById(id) {
  const rows = await execute(SELECT + ' WHERE dr.id = ? LIMIT 1', [id]);
  return toReport(rows[0]);
}

/** Newest first; `open` keeps only the ones no admin has attended. */
export async function list({ open = false, limit = 50 } = {}) {
  const where = open ? ' WHERE dr.resolved_at IS NULL' : '';
  const rows = await execute(SELECT + where + ' ORDER BY dr.created_at DESC, dr.id DESC LIMIT ?', [
    String(limit),
  ]);
  return rows.map(toReport);
}

export async function countOpen() {
  const rows = await execute(
    'SELECT COUNT(*) AS total FROM driver_reports WHERE resolved_at IS NULL',
  );
  return Number(rows[0]?.total ?? 0);
}

/** Open reports per truck: Map(truckId → count). */
export async function openCountByTruck() {
  const rows = await execute(
    `SELECT truck_id, COUNT(*) AS total FROM driver_reports
     WHERE resolved_at IS NULL AND truck_id IS NOT NULL GROUP BY truck_id`,
  );
  return new Map(rows.map((row) => [Number(row.truck_id), Number(row.total)]));
}

export async function resolve(conn, id, adminId, resolvedAt) {
  const result = await execute(
    'UPDATE driver_reports SET resolved_at = ?, resolved_by = ? WHERE id = ? AND resolved_at IS NULL',
    [resolvedAt, adminId, id],
    conn,
  );
  return result.affectedRows > 0;
}
