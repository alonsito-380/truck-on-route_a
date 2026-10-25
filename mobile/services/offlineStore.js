import * as SQLite from 'expo-sqlite';

// The driver's offline bundle (GET /driver/me/offline), kept on the phone (FR-046).

const BUNDLE_KEY = 'bundle';
let opening = null;

function database() {
  opening ??= (async () => {
    const db = await SQLite.openDatabaseAsync('driver-cache.db');
    await db.execAsync(
      'CREATE TABLE IF NOT EXISTS driver_cache (key TEXT PRIMARY KEY, json TEXT, updated_at TEXT)',
    );
    return db;
  })().catch((error) => {
    opening = null;
    throw error;
  });
  return opening;
}

export async function save(bundle) {
  const db = await database();
  await db.runAsync(
    'INSERT OR REPLACE INTO driver_cache (key, json, updated_at) VALUES (?, ?, ?)',
    BUNDLE_KEY,
    JSON.stringify(bundle),
    new Date().toISOString(),
  );
}

/** The saved bundle and when it was saved, or null. */
export async function load() {
  const db = await database();
  const row = await db.getFirstAsync(
    'SELECT json, updated_at FROM driver_cache WHERE key = ?',
    BUNDLE_KEY,
  );
  if (!row) return null;
  try {
    return { bundle: JSON.parse(row.json), updatedAt: row.updated_at };
  } catch {
    return null;
  }
}

export async function clear() {
  const db = await database();
  await db.runAsync('DELETE FROM driver_cache');
}
