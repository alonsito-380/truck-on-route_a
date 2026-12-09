import { execute } from '../config/db.js';

function toRun(row) {
  if (!row) return null;
  return {
    id: Number(row.id),
    assignmentId: Number(row.assignment_id),
    serviceDate: row.service_date,
    startedAt: row.started_at,
    finishedAt: row.finished_at ?? null,
  };
}

const SELECT = `SELECT id, assignment_id, DATE_FORMAT(service_date, '%Y-%m-%d') AS service_date,
                       started_at, finished_at FROM route_runs`;

/** The run of an assignment on a service day, or null when the driver has not started. */
export async function findByAssignmentAndDate(assignmentId, serviceDate) {
  const rows = await execute(SELECT + ' WHERE assignment_id = ? AND service_date = ? LIMIT 1', [
    assignmentId,
    serviceDate,
  ]);
  return toRun(rows[0]);
}

export async function insert({ assignment, serviceDate, startedAt }) {
  const result = await execute(
    `INSERT INTO route_runs (assignment_id, driver_id, truck_id, route_id, service_date, started_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [
      assignment.id,
      assignment.driverId,
      assignment.truckId,
      assignment.routeId,
      serviceDate,
      startedAt,
    ],
  );
  return Number(result.insertId);
}

export async function finish(id, finishedAt) {
  await execute('UPDATE route_runs SET finished_at = ? WHERE id = ? AND finished_at IS NULL', [
    finishedAt,
    id,
  ]);
}
