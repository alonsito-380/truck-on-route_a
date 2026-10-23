import { execute } from '../config/db.js';
import { fromDbGeoJson } from '../utils/geo.js';

/** The citizen's home address with its colonia, or null. */
export async function findByUser(userId) {
  const rows = await execute(
    `SELECT a.address_text, ST_AsGeoJSON(a.location) AS location, c.id AS colonia_id,
            c.name AS colonia_name
     FROM addresses a
     LEFT JOIN colonias c ON c.id = a.colonia_id
     WHERE a.user_id = ?
     LIMIT 1`,
    [userId],
  );
  const row = rows[0];
  if (!row) return null;
  return {
    addressText: row.address_text,
    location: fromDbGeoJson(row.location),
    colonia: row.colonia_id ? { id: Number(row.colonia_id), name: row.colonia_name } : null,
  };
}
