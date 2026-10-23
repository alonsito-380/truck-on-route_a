import { execute } from '../config/db.js';
import { fromDbGeoJson, toGeoJsonText } from '../utils/geo.js';

const toSummary = (row) => ({
  id: Number(row.id),
  name: row.name,
  centroid: fromDbGeoJson(row.centroid),
});

/** Lowercase without accents; the column collation already ignores accents and case. */
export function normalizeQuery(text) {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim();
}

/** Colonias whose name starts with the text (max 20). */
export async function search(query) {
  const rows = await execute(
    `SELECT id, name, ST_AsGeoJSON(centroid) AS centroid
     FROM colonias
     WHERE is_active = 1 AND name_search LIKE ?
     ORDER BY name
     LIMIT 20`,
    [normalizeQuery(query).replace(/[\\%_]/g, '\\$&') + '%'],
  );
  return rows.map(toSummary);
}

/** Colonia that contains a GeoJSON point, or null. The point is never stored (FR-021). */
export async function locate(point) {
  const rows = await execute(
    `SELECT id, name, ST_AsGeoJSON(centroid) AS centroid
     FROM colonias
     WHERE is_active = 1 AND ST_Contains(zone, ST_GeomFromGeoJSON(?))
     LIMIT 1`,
    [toGeoJsonText(point)],
  );
  return rows[0] ? toSummary(rows[0]) : null;
}

export async function findById(id) {
  const rows = await execute(
    `SELECT id, name, ST_AsGeoJSON(zone) AS zone, ST_AsGeoJSON(centroid) AS centroid
     FROM colonias WHERE id = ? AND is_active = 1 LIMIT 1`,
    [id],
  );
  const row = rows[0];
  if (!row) return null;
  return { ...toSummary(row), zone: fromDbGeoJson(row.zone) };
}

/** Zones of the colonias of a route, keyed by colonia id. */
export async function findZonesForRoute(routeId) {
  const rows = await execute(
    `SELECT c.id, ST_AsGeoJSON(c.zone) AS zone
     FROM route_colonias rc
     JOIN colonias c ON c.id = rc.colonia_id
     WHERE rc.route_id = ?`,
    [routeId],
  );
  return new Map(rows.map((row) => [Number(row.id), fromDbGeoJson(row.zone)]));
}
