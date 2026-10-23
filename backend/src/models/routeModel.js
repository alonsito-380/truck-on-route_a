import { execute } from '../config/db.js';
import { fromDbGeoJson } from '../utils/geo.js';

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
      name: c.name,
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
