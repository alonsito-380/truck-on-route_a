// Integration tests use the recoleccion_test database of the local MySQL (see .env.test).
import { closePool, pool } from '../../src/config/db.js';
import { env } from '../../src/config/env.js';
import { migrate } from '../../scripts/migrate.js';

// Children first is not required (FOREIGN_KEY_CHECKS is off), but keep every table listed.
const TABLES = [
  'driver_reports',
  'route_runs',
  'audit_logs',
  'app_settings',
  'contact_info',
  'faqs',
  'notification_logs',
  'colonia_visits',
  'driver_shifts',
  'route_assignments',
  'truck_positions',
  'gps_devices',
  'trucks',
  'addresses',
  'route_schedules',
  'route_colonias',
  'routes',
  'colonias',
  'push_tokens',
  'password_resets',
  'sessions',
  'users',
];

function assertTestDatabase() {
  if (!env.DB_NAME.endsWith('_test')) {
    throw new Error(`Las pruebas solo corren contra una BD *_test (DB_NAME=${env.DB_NAME})`);
  }
}

export async function setupTestDb() {
  assertTestDatabase();
  await migrate({ database: env.DB_NAME, log: () => {} });
}

export async function resetTestDb() {
  assertTestDatabase();
  const connection = await pool.getConnection();
  try {
    await connection.query('SET FOREIGN_KEY_CHECKS = 0');
    for (const table of TABLES) await connection.query('TRUNCATE TABLE ' + table);
    await connection.query('SET FOREIGN_KEY_CHECKS = 1');
  } finally {
    connection.release();
  }
}

export async function teardownTestDb() {
  await closePool();
}
