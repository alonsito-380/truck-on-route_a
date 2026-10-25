import { execute } from '../config/db.js';

const toTime = (value) => (value ? String(value).slice(0, 5) : null);

function toShift(row) {
  return {
    id: Number(row.id),
    driverId: Number(row.driver_id),
    routeScheduleId: Number(row.route_schedule_id),
    weekday: Number(row.weekday),
    startTime: toTime(row.start_time),
    endTime: toTime(row.end_time),
    route: { id: Number(row.route_id), name: row.route_name },
    truck: { id: Number(row.truck_id), economicNumber: row.economic_number },
  };
}

const SELECT_SHIFTS = `
  SELECT ds.id, ds.driver_id, ds.route_schedule_id, ds.truck_id, s.weekday, s.start_time,
         s.end_time, s.route_id, r.name AS route_name, t.economic_number
  FROM driver_shifts ds
  JOIN route_schedules s ON s.id = ds.route_schedule_id
  JOIN routes r ON r.id = s.route_id AND r.is_active = 1
  JOIN trucks t ON t.id = ds.truck_id`;

/** Weekly schedule of a driver (FR-042), Monday first. */
export async function listByDriver(driverId, conn) {
  const rows = await execute(
    SELECT_SHIFTS + ' WHERE ds.driver_id = ? ORDER BY s.weekday',
    [driverId],
    conn,
  );
  return rows.map(toShift);
}

/** Shifts already planned on some route days, by any driver. */
export async function listByRouteSchedule(routeScheduleIds, conn) {
  if (routeScheduleIds.length === 0) return [];
  const rows = await execute(
    SELECT_SHIFTS + ' WHERE ds.route_schedule_id MEMBER OF (CAST(? AS JSON))',
    [JSON.stringify(routeScheduleIds)],
    conn,
  );
  return rows.map(toShift);
}

/** Replaces the driver's week: rows are { routeScheduleId, truckId }. */
export async function replaceForDriver(conn, driverId, rows) {
  await execute('DELETE FROM driver_shifts WHERE driver_id = ?', [driverId], conn);
  for (const row of rows) {
    await execute(
      'INSERT INTO driver_shifts (driver_id, route_schedule_id, truck_id) VALUES (?, ?, ?)',
      [driverId, row.routeScheduleId, row.truckId],
      conn,
    );
  }
}
