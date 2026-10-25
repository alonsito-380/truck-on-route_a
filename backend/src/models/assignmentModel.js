import { execute } from '../config/db.js';

function toAssignment(row) {
  if (!row) return null;
  return {
    id: Number(row.id),
    routeId: Number(row.route_id),
    truckId: Number(row.truck_id),
    driverId: Number(row.driver_id),
    assignedAt: row.assigned_at,
  };
}

/** The current assignment of a route (at most one, enforced by a UNIQUE key). */
export async function findActiveByRoute(routeId) {
  const rows = await execute(
    `SELECT id, route_id, truck_id, driver_id, assigned_at
     FROM route_assignments WHERE active_route_id = ? LIMIT 1`,
    [routeId],
  );
  return toAssignment(rows[0]);
}

export async function findActiveByTruck(truckId) {
  const rows = await execute(
    `SELECT id, route_id, truck_id, driver_id, assigned_at
     FROM route_assignments WHERE active_truck_id = ? LIMIT 1`,
    [truckId],
  );
  return toAssignment(rows[0]);
}

/** Same as findActiveByRoute but locks the row for the rest of the transaction. */
export async function findActiveByRouteForUpdate(conn, routeId) {
  const rows = await execute(
    `SELECT id, route_id, truck_id, driver_id, assigned_at
     FROM route_assignments WHERE active_route_id = ? LIMIT 1 FOR UPDATE`,
    [routeId],
    conn,
  );
  return toAssignment(rows[0]);
}

/** The driver's current assignment (a driver works one route at a time). */
export async function findActiveByDriver(driverId, conn) {
  const rows = await execute(
    `SELECT id, route_id, truck_id, driver_id, assigned_at
     FROM route_assignments WHERE driver_id = ? AND unassigned_at IS NULL LIMIT 1`,
    [driverId],
    conn,
  );
  return toAssignment(rows[0]);
}

export async function insert(conn, { routeId, truckId, driverId, assignedBy, assignedAt }) {
  const result = await execute(
    `INSERT INTO route_assignments (route_id, truck_id, driver_id, assigned_at, assigned_by)
     VALUES (?, ?, ?, ?, ?)`,
    [routeId, truckId, driverId, assignedAt, assignedBy],
    conn,
  );
  return Number(result.insertId);
}

export async function close(conn, id, at) {
  await execute(
    'UPDATE route_assignments SET unassigned_at = ? WHERE id = ? AND unassigned_at IS NULL',
    [at, id],
    conn,
  );
}
