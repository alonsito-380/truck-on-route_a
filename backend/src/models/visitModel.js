import { execute } from '../config/db.js';

/** First entry of the day; later entries are ignored thanks to the UNIQUE key. */
export async function markEntered({ serviceDate, truckId, routeId, coloniaId, at }) {
  const result = await execute(
    `INSERT IGNORE INTO colonia_visits (service_date, truck_id, route_id, colonia_id, entered_at)
     VALUES (?, ?, ?, ?, ?)`,
    [serviceDate, truckId, routeId, coloniaId, at],
  );
  return result.affectedRows === 1;
}

export async function markLeft({ serviceDate, routeId, coloniaId, at }) {
  const result = await execute(
    `UPDATE colonia_visits SET left_at = ?
     WHERE service_date = ? AND route_id = ? AND colonia_id = ? AND left_at IS NULL`,
    [at, serviceDate, routeId, coloniaId],
  );
  return result.affectedRows === 1;
}

/** Visits of a route on a day, keyed by colonia id. */
export async function listForRouteDate(routeId, serviceDate) {
  const rows = await execute(
    `SELECT colonia_id, entered_at, left_at
     FROM colonia_visits WHERE route_id = ? AND service_date = ?`,
    [routeId, serviceDate],
  );
  return new Map(
    rows.map((row) => [Number(row.colonia_id), { enteredAt: row.entered_at, leftAt: row.left_at }]),
  );
}
