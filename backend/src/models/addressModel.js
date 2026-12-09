import { execute } from '../config/db.js';
import { fromDbGeoJson, toGeoJsonText } from '../utils/geo.js';
import { titleCaseName } from '../utils/text.js';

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
    colonia: row.colonia_id
      ? { id: Number(row.colonia_id), name: titleCaseName(row.colonia_name) }
      : null,
  };
}

/** Creates or replaces the citizen's single home address. */
export async function upsert(userId, { addressText, location, coloniaId }) {
  await execute(
    `INSERT INTO addresses (user_id, address_text, colonia_id, location)
     VALUES (?, ?, ?, ST_GeomFromGeoJSON(?))
     ON DUPLICATE KEY UPDATE address_text = VALUES(address_text),
       colonia_id = VALUES(colonia_id), location = VALUES(location)`,
    [userId, addressText, coloniaId, toGeoJsonText(location)],
  );
}

export async function deleteByUser(conn, userId) {
  await execute('DELETE FROM addresses WHERE user_id = ?', [userId], conn);
}
