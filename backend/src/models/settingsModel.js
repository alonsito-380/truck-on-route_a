import { execute } from '../config/db.js';

export async function get(key) {
  const rows = await execute(
    'SELECT setting_value FROM app_settings WHERE setting_key = ? LIMIT 1',
    [key],
  );
  return rows[0]?.setting_value ?? null;
}

export async function set(key, value, conn) {
  await execute(
    `INSERT INTO app_settings (setting_key, setting_value) VALUES (?, ?)
     ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)`,
    [key, String(value)],
    conn,
  );
}
