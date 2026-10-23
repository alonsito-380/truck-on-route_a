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
