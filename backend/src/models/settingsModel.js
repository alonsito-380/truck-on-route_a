import { execute } from '../config/db.js';

export async function get(key) {
  const rows = await execute(
    'SELECT setting_value FROM app_settings WHERE setting_key = ? LIMIT 1',
    [key],
  );
  return rows[0]?.setting_value ?? null;
}
