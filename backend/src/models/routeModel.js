import { execute } from '../config/db.js';
import { fromDbGeoJson, toGeoJsonText } from '../utils/geo.js';
import { titleCaseName } from '../utils/text.js';

const toTime = (value) => (value ? String(value).slice(0, 5) : null);

/** Route with its path (GeoJSON) and its colonias in order, with their stretch of the path. */
export async function findWithColonias(routeId) {
  const routes = await execute(
    `SELECT id, name, ST_AsGeoJSON(path) AS path, path_length_m
     FROM routes WHERE id = ? AND is_active = 1 LIMIT 1`,
    [routeId],
  );
  const route = routes[0];
  if (!route) return null;
  const colonias = await execute(
    `SELECT c.id, c.name, rc.position, rc.entry_progress_m, rc.exit_progress_m
     FROM route_colonias rc
     JOIN colonias c ON c.id = rc.colonia_id
     WHERE rc.route_id = ?
     ORDER BY rc.position`,
    [routeId],
  );
  return {
    id: Number(route.id),
    name: route.name,
    path: fromDbGeoJson(route.path),
    pathLengthM: Number(route.path_length_m),
    colonias: colonias.map((c) => ({
      id: Number(c.id),
      name: titleCaseName(c.name),
      position: Number(c.position),
      entryProgressM: Number(c.entry_progress_m),
      exitProgressM: Number(c.exit_progress_m),
    })),
  };
}

/** Active routes that cover a colonia, each with its weekly schedule. */
export async function findRoutesForColonia(coloniaId) {
  const rows = await execute(
    `SELECT r.id AS route_id, r.name AS route_name, rc.entry_progress_m, rc.exit_progress_m,
            s.id AS schedule_id, s.weekday, s.start_time, s.end_time
     FROM route_colonias rc
     JOIN routes r ON r.id = rc.route_id AND r.is_active = 1
     LEFT JOIN route_schedules s ON s.route_id = r.id
     WHERE rc.colonia_id = ?
     ORDER BY r.id, s.weekday`,
    [coloniaId],
  );
  const routes = new Map();
  for (const row of rows) {
    const id = Number(row.route_id);
    if (!routes.has(id)) {
      routes.set(id, {
        routeId: id,
        routeName: row.route_name,
        entryProgressM: Number(row.entry_progress_m),
        exitProgressM: Number(row.exit_progress_m),
        schedules: [],
      });
    }
    if (row.schedule_id) {
      routes.get(id).schedules.push({
        id: Number(row.schedule_id),
        weekday: Number(row.weekday),
        startTime: toTime(row.start_time),
        endTime: toTime(row.end_time),
      });
    }
  }
  return [...routes.values()];
}

/** Routes of a colonia that operate on a given weekday (1 = Monday … 7 = Sunday). */
export async function findRoutesForColoniaOnWeekday(coloniaId, weekday) {
  const routes = await findRoutesForColonia(coloniaId);
  return routes
    .map((route) => ({ ...route, schedule: route.schedules.find((s) => s.weekday === weekday) }))
    .filter((route) => route.schedule);
}

export async function findSchedules(routeId) {
  const rows = await execute(
    'SELECT id, weekday, start_time, end_time FROM route_schedules WHERE route_id = ? ORDER BY weekday',
    [routeId],
  );
  return rows.map((row) => ({
    id: Number(row.id),
    weekday: Number(row.weekday),
    startTime: toTime(row.start_time),
    endTime: toTime(row.end_time),
  }));
}

const ADMIN_SELECT = `
  SELECT r.id, r.name, ST_AsGeoJSON(r.path) AS path, r.path_length_m,
         a.id AS assignment_id, a.truck_id, t.economic_number, a.driver_id,
         u.full_name AS driver_name, a.assigned_at
  FROM routes r
  LEFT JOIN route_assignments a ON a.active_route_id = r.id
  LEFT JOIN trucks t ON t.id = a.truck_id
  LEFT JOIN users u ON u.id = a.driver_id
  WHERE r.is_active = 1`;

/** Active routes for the panel, with their colonias, weekly schedule and current assignment. */
export async function list() {
  return toAdminRoutes(await execute(ADMIN_SELECT + ' ORDER BY r.name'));
}

export async function findAdminById(id) {
  const routes = await toAdminRoutes(await execute(ADMIN_SELECT + ' AND r.id = ?', [id]));
  return routes[0] ?? null;
}

async function toAdminRoutes(rows) {
  const routes = [];
  for (const row of rows) {
    const id = Number(row.id);
    const withColonias = await findWithColonias(id);
    routes.push({
      id,
      name: row.name,
      path: fromDbGeoJson(row.path),
      pathLengthM: Number(row.path_length_m),
      colonias: withColonias.colonias,
      schedules: await findSchedules(id),
      assignment: row.assignment_id
        ? {
            id: Number(row.assignment_id),
            assignedAt: row.assigned_at,
            truck: { id: Number(row.truck_id), economicNumber: row.economic_number },
            driver: { id: Number(row.driver_id), fullName: row.driver_name },
          }
        : null,
    });
  }
  return routes;
}

export async function insert(conn, { name, path, pathLengthM }) {
  const result = await execute(
    'INSERT INTO routes (name, path, path_length_m) VALUES (?, ST_GeomFromGeoJSON(?), ?)',
    [name, toGeoJsonText(path), pathLengthM],
    conn,
  );
  return Number(result.insertId);
}

export async function update(conn, id, { name, path, pathLengthM }) {
  await execute(
    'UPDATE routes SET name = ?, path = ST_GeomFromGeoJSON(?), path_length_m = ? WHERE id = ?',
    [name, toGeoJsonText(path), pathLengthM, id],
    conn,
  );
}

export async function deactivate(conn, id) {
  await execute('UPDATE routes SET is_active = 0 WHERE id = ?', [id], conn);
}

/** Replaces the colonias of a route: rows are { coloniaId, position, entry/exitProgressM }. */
export async function replaceColonias(conn, routeId, rows) {
  await execute('DELETE FROM route_colonias WHERE route_id = ?', [routeId], conn);
  for (const row of rows) {
    await execute(
      `INSERT INTO route_colonias
         (route_id, colonia_id, position, entry_progress_m, exit_progress_m)
       VALUES (?, ?, ?, ?, ?)`,
      [routeId, row.coloniaId, row.position, row.entryProgressM, row.exitProgressM],
      conn,
    );
  }
}

/**
 * Sets the weekly schedule. Days that stay keep their id, so the driver shifts planned on them
 * survive; removed days are deleted (and their shifts with them, ON DELETE CASCADE).
 */
export async function replaceSchedules(conn, routeId, rows) {
  const weekdays = rows.map((row) => row.weekday);
  await execute(
    'DELETE FROM route_schedules WHERE route_id = ? AND NOT (weekday MEMBER OF (CAST(? AS JSON)))',
    [routeId, JSON.stringify(weekdays)],
    conn,
  );
  for (const row of rows) {
    await execute(
      `INSERT INTO route_schedules (route_id, weekday, start_time, end_time)
       VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE start_time = VALUES(start_time), end_time = VALUES(end_time)`,
      [routeId, row.weekday, row.startTime, row.endTime],
      conn,
    );
  }
}

export async function findSchedulesByIds(ids, conn) {
  if (ids.length === 0) return [];
  const rows = await execute(
    `SELECT s.id, s.route_id, r.name AS route_name, s.weekday, s.start_time, s.end_time
     FROM route_schedules s
     JOIN routes r ON r.id = s.route_id AND r.is_active = 1
     WHERE s.id MEMBER OF (CAST(? AS JSON))`,
    [JSON.stringify(ids)],
    conn,
  );
  return rows.map((row) => ({
    id: Number(row.id),
    routeId: Number(row.route_id),
    routeName: row.route_name,
    weekday: Number(row.weekday),
    startTime: toTime(row.start_time),
    endTime: toTime(row.end_time),
  }));
}
