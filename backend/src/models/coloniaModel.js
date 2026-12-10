import { execute } from '../config/db.js';
import { fromDbGeoJson, toGeoJsonText } from '../utils/geo.js';
import { escapeLike } from '../utils/sql.js';
import { titleCaseName } from '../utils/text.js';

// Names are saved as "Santa Catarina"; old rows are shown the same way until normalized.
const toSummary = (row) => ({
  id: Number(row.id),
  name: titleCaseName(row.name),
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

/**
 * Colonias with a word that starts with the text, so "loma" finds "La Loma" (max 20).
 * Names that start with the text come first.
 */
export async function search(query) {
  const text = escapeLike(normalizeQuery(query));
  const rows = await execute(
    `SELECT id, name, ST_AsGeoJSON(centroid) AS centroid
     FROM colonias
     WHERE is_active = 1 AND (name_search LIKE ? OR name_search LIKE ?)
     ORDER BY name_search NOT LIKE ?, name
     LIMIT 20`,
    [text + '%', '% ' + text + '%', text + '%'],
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

// "La registrada más cercana": only when the point is this close to a colonia's center.
export const NEAREST_MAX_METERS = 3000;

/** Active colonia whose center is nearest to the point (within maxMeters), or null. */
export async function nearest(point, maxMeters = NEAREST_MAX_METERS) {
  const rows = await execute(
    `SELECT id, name, ST_AsGeoJSON(centroid) AS centroid,
            ST_Distance_Sphere(centroid, ST_GeomFromGeoJSON(?)) AS meters
     FROM colonias
     WHERE is_active = 1
     ORDER BY meters
     LIMIT 1`,
    [toGeoJsonText(point)],
  );
  const row = rows[0];
  return row && Number(row.meters) <= maxMeters ? toSummary(row) : null;
}

/** Every active colonia (id, name, center), by name: the list to pick one from. */
export async function listActive() {
  const rows = await execute(
    `SELECT id, name, ST_AsGeoJSON(centroid) AS centroid FROM colonias
     WHERE is_active = 1 ORDER BY name`,
  );
  return rows.map(toSummary);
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

/** True when MySQL accepts the polygon as valid (closed, no self-intersections). */
export async function isValidZone(zone) {
  try {
    const rows = await execute('SELECT ST_IsValid(ST_GeomFromGeoJSON(?)) AS valid', [
      toGeoJsonText(zone),
    ]);
    return Number(rows[0].valid) === 1;
  } catch {
    // ST_GeomFromGeoJSON rejects some malformed geometries instead of returning 0.
    return false;
  }
}

/** Active colonias with their zone, for the panel (optionally filtered by name). */
export async function listAdmin({ q } = {}) {
  const filter = q ? escapeLike(normalizeQuery(q)) : '';
  const rows = await execute(
    `SELECT c.id, c.name, ST_AsGeoJSON(c.zone) AS zone, ST_AsGeoJSON(c.centroid) AS centroid,
            (SELECT COUNT(*) FROM route_colonias rc
             JOIN routes r ON r.id = rc.route_id AND r.is_active = 1
             WHERE rc.colonia_id = c.id) AS route_count
     FROM colonias c
     WHERE c.is_active = 1 AND c.name_search LIKE ?
     ORDER BY c.name`,
    ['%' + filter + '%'],
  );
  return rows.map((row) => ({
    ...toSummary(row),
    zone: fromDbGeoJson(row.zone),
    routeCount: Number(row.route_count),
  }));
}

export async function insert(conn, { name, zone, centroid }) {
  const result = await execute(
    `INSERT INTO colonias (name, zone, centroid)
     VALUES (?, ST_GeomFromGeoJSON(?), ST_GeomFromGeoJSON(?))`,
    [titleCaseName(name), toGeoJsonText(zone), toGeoJsonText(centroid)],
    conn,
  );
  return Number(result.insertId);
}

/** Updates the name and/or the zone (with its centroid). */
export async function update(conn, id, { name, zone, centroid }) {
  await execute(
    `UPDATE colonias SET
       name = COALESCE(?, name),
       zone = COALESCE(ST_GeomFromGeoJSON(?), zone),
       centroid = COALESCE(ST_GeomFromGeoJSON(?), centroid)
     WHERE id = ?`,
    [
      name ? titleCaseName(name) : null,
      zone ? toGeoJsonText(zone) : null,
      centroid ? toGeoJsonText(centroid) : null,
      id,
    ],
    conn,
  );
}

export async function deactivate(conn, id) {
  await execute('UPDATE colonias SET is_active = 0 WHERE id = ?', [id], conn);
}

/** Active routes that include a colonia: { id, name }. */
export async function listActiveRoutes(coloniaId, conn) {
  const rows = await execute(
    `SELECT r.id, r.name
     FROM route_colonias rc
     JOIN routes r ON r.id = rc.route_id AND r.is_active = 1
     WHERE rc.colonia_id = ?
     ORDER BY r.name`,
    [coloniaId],
    conn,
  );
  return rows.map((row) => ({ id: Number(row.id), name: row.name }));
}

/** Active colonias with their zone, by id (for validating a route). */
export async function findManyWithZone(ids, conn) {
  if (ids.length === 0) return [];
  const rows = await execute(
    `SELECT id, name, ST_AsGeoJSON(zone) AS zone, ST_AsGeoJSON(centroid) AS centroid
     FROM colonias
     WHERE is_active = 1 AND id MEMBER OF (CAST(? AS JSON))`,
    [JSON.stringify(ids)],
    conn,
  );
  return rows.map((row) => ({ ...toSummary(row), zone: fromDbGeoJson(row.zone) }));
}

/**
 * Saves every existing name with a capital letter at the start of each word ("santa catarina"
 * → "Santa Catarina"). Runs when the server starts; returns how many rows changed.
 */
export async function normalizeNames() {
  const rows = await execute('SELECT id, name FROM colonias');
  let changed = 0;
  for (const row of rows) {
    const name = titleCaseName(row.name);
    if (name !== row.name) {
      await execute('UPDATE colonias SET name = ? WHERE id = ?', [name, row.id]);
      changed += 1;
    }
  }
  return changed;
}
