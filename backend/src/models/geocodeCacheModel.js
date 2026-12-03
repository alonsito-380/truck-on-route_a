import { execute } from '../config/db.js';

/** Cached Nominatim answer for a normalized query, or null. */
export async function find(queryKey) {
  const rows = await execute('SELECT results FROM geocode_cache WHERE query_key = ? LIMIT 1', [
    queryKey,
  ]);
  if (!rows[0]) return null;
  const { results } = rows[0];
  return typeof results === 'string' ? JSON.parse(results) : results;
}

export async function save(queryKey, results) {
  await execute(
    `INSERT INTO geocode_cache (query_key, results) VALUES (?, CAST(? AS JSON))
     ON DUPLICATE KEY UPDATE results = VALUES(results), created_at = CURRENT_TIMESTAMP(3)`,
    [queryKey, JSON.stringify(results)],
  );
}
