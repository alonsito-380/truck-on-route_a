// Loads .env.test first, then fills anything missing with harmless test values so that
// unit tests run without a local .env.test (for example in CI).
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const backendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
dotenv.config({ path: path.join(backendRoot, '.env.test'), quiet: true });

const defaults = {
  NODE_ENV: 'test',
  PORT: '3001',
  APP_TIMEZONE: 'America/Mexico_City',
  DB_HOST: '127.0.0.1',
  DB_PORT: '3306',
  DB_NAME: 'recoleccion_test',
  DB_USER: 'app_user',
  DB_POOL_LIMIT: '5',
  JWT_ACCESS_SECRET: 'test-access-secret-test-access-secret-0001',
  JWT_ACCESS_TTL: '15m',
  GPS_KEY_PEPPER: 'test-gps-pepper-test-gps-pepper-test-0001',
  SMTP_HOST: '127.0.0.1',
  SMTP_PORT: '1025',
  MAIL_FROM: 'Pruebas <no-responder@test.local>',
  PUSH_DRIVER: 'log',
  STORAGE_DRIVER: 'disk',
  UPLOADS_DIR: './uploads-test',
  MAP_STYLE_URL: 'https://tiles.openfreemap.org/styles/liberty',
  MAP_STYLE_DARK_URL: 'https://tiles.openfreemap.org/styles/dark',
  MAP_CENTER_LAT: '20.1767',
  MAP_CENTER_LNG: '-98.0525',
  MAP_ZOOM: '14',
  ADMIN_WEB_ORIGIN: 'http://localhost:5173',
  LOG_LEVEL: 'silent',
};

for (const [key, value] of Object.entries(defaults)) {
  if (!process.env[key]) process.env[key] = value;
}
