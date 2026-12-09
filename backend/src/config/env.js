import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { z } from 'zod';

const backendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const envFile = process.env.NODE_ENV === 'test' ? '.env.test' : '.env';
dotenv.config({ path: path.join(backendRoot, envFile), quiet: true });

/**
 * MySQL connection in this order: Railway's MYSQLHOST/MYSQLPORT/MYSQLUSER/MYSQLPASSWORD/
 * MYSQLDATABASE, then MYSQL_URL (mysql://user:pass@host:port/db), then the DB_* variables
 * (local .env). Returns only the DB_* values that a Railway variable provides.
 */
export function railwayDbEnv(source) {
  if (source.MYSQLHOST) {
    const fromVars = {
      DB_HOST: source.MYSQLHOST,
      DB_PORT: source.MYSQLPORT,
      DB_USER: source.MYSQLUSER,
      DB_PASSWORD: source.MYSQLPASSWORD,
      DB_NAME: source.MYSQLDATABASE,
    };
    return Object.fromEntries(Object.entries(fromVars).filter(([, v]) => v));
  }
  if (source.MYSQL_URL) {
    const url = new URL(source.MYSQL_URL);
    return {
      DB_HOST: url.hostname,
      DB_PORT: url.port || '3306',
      DB_USER: decodeURIComponent(url.username),
      DB_PASSWORD: decodeURIComponent(url.password),
      DB_NAME: decodeURIComponent(url.pathname.replace(/^\//, '')),
    };
  }
  return {};
}

// Empty strings in .env files are treated as "not set".
const optional = (schema) => z.preprocess((v) => (v === '' ? undefined : v), schema.optional());
const required = (schema) => z.preprocess((v) => (v === '' ? undefined : v), schema);
const secret = required(z.string().min(32, 'Debe tener al menos 32 caracteres'));

const schema = z
  .object({
    NODE_ENV: required(z.enum(['development', 'test', 'production'])),
    PORT: required(z.coerce.number().int().positive()),
    APP_TIMEZONE: required(z.string()),
    DB_HOST: required(z.string()),
    DB_PORT: required(z.coerce.number().int().positive()),
    DB_NAME: required(z.string()),
    DB_USER: required(z.string()),
    DB_PASSWORD: z.string().default(''),
    DB_POOL_LIMIT: required(z.coerce.number().int().positive()),
    DB_SSL_CA: optional(z.string()),
    DB_MIGRATOR_USER: optional(z.string()),
    DB_MIGRATOR_PASSWORD: optional(z.string()),
    JWT_ACCESS_SECRET: secret,
    JWT_ACCESS_SECRET_PREVIOUS: optional(z.string().min(32)),
    JWT_ACCESS_TTL: required(z.string()),
    GPS_KEY_PEPPER: secret,
    SMTP_HOST: required(z.string()),
    SMTP_PORT: required(z.coerce.number().int().positive()),
    SMTP_USER: optional(z.string()),
    SMTP_PASSWORD: optional(z.string()),
    MAIL_FROM: required(z.string()),
    PUSH_DRIVER: required(z.enum(['socket', 'expo', 'log'])),
    EXPO_ACCESS_TOKEN: optional(z.string()),
    STORAGE_DRIVER: required(z.enum(['disk', 's3'])),
    UPLOADS_DIR: required(z.string()),
    S3_ENDPOINT: optional(z.url()),
    S3_REGION: optional(z.string()),
    S3_BUCKET: optional(z.string()),
    S3_ACCESS_KEY_ID: optional(z.string()),
    S3_SECRET_ACCESS_KEY: optional(z.string()),
    MAP_STYLE_URL: required(z.url()),
    MAP_STYLE_DARK_URL: required(z.url()),
    MAP_CENTER_LAT: required(z.coerce.number().min(-90).max(90)),
    MAP_CENTER_LNG: required(z.coerce.number().min(-180).max(180)),
    MAP_ZOOM: required(z.coerce.number().min(0).max(22)),
    MAP_MAX_BOUNDS_KM: required(z.coerce.number().positive().default(15)),
    MAP_SATELLITE_TILES_URL: required(
      z
        .string()
        .default(
          'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        ),
    ),
    MAP_SATELLITE_ATTRIBUTION: required(
      z
        .string()
        .default('Imágenes © Esri, Maxar, Earthstar Geographics y la comunidad de usuarios de GIS'),
    ),
    // Map provider: google needs GOOGLE_MAPS_API_KEY; without it the maps use MapLibre.
    MAP_PROVIDER: required(z.enum(['google', 'maplibre']).default('google')),
    GOOGLE_MAPS_API_KEY: optional(z.string().max(200)),
    // Map ID from Google Cloud (needed for the truck markers); DEMO_MAP_ID works for testing.
    GOOGLE_MAPS_MAP_ID: optional(z.string().max(100)),
    // Free OpenStreetMap services (docs/cierre-decisiones.md): Nominatim finds a colonia by name,
    // OSRM draws a route along the streets. Nominatim requires a User-Agent that names the app.
    NOMINATIM_URL: required(z.url().default('https://nominatim.openstreetmap.org')),
    NOMINATIM_USER_AGENT: required(
      z.string().min(5).default('RecoleccionHuauchinango/1.0 (panel de administracion)'),
    ),
    OSRM_URL: required(z.url().default('https://router.project-osrm.org')),
    // Branding of the city (GET /config/public): name, slogan and background photo of the
    // splash and login screens. An empty APP_TAGLINE hides the slogan; an empty
    // CITY_BACKGROUND_URL uses the photo bundled with the app and the panel.
    CITY_NAME: required(z.string().trim().min(1).max(80).default('Huauchinango')),
    APP_TAGLINE: z.preprocess(
      (v) => (v === undefined ? 'Una ciudad más limpia' : String(v).trim()),
      z.string().max(120),
    ),
    CITY_BACKGROUND_URL: optional(z.url()),
    // Data controller shown in the privacy notice (LFPDPPP); empty until the owner fills them.
    PRIVACY_RESPONSIBLE_NAME: optional(z.string().max(200)),
    PRIVACY_RESPONSIBLE_ADDRESS: optional(z.string().max(300)),
    PRIVACY_CONTACT_EMAIL: optional(z.email()),
    ADMIN_WEB_ORIGIN: optional(z.url()),
    // Extra origins allowed by CORS and Socket.IO, separated by commas (e.g. the Railway panel).
    CORS_ORIGINS: z.preprocess(
      (v) =>
        String(v ?? '')
          .split(',')
          .map((origin) => origin.trim().replace(/\/+$/, ''))
          .filter(Boolean),
      z.array(z.url()),
    ),
    // 'strict' locally and behind one domain; 'none' when the panel and API are on different sites.
    COOKIE_SAMESITE: required(z.enum(['strict', 'lax', 'none']).default('strict')),
    DEMO_GPS_DEVICE_KEY: optional(z.string()),
    DEMO_USER_PASSWORD: optional(z.string()),
    LOG_LEVEL: required(z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])),
  })
  .superRefine((value, ctx) => {
    if (!value.ADMIN_WEB_ORIGIN && value.CORS_ORIGINS.length === 0) {
      ctx.addIssue({
        code: 'custom',
        path: ['CORS_ORIGINS'],
        message: 'Define CORS_ORIGINS o ADMIN_WEB_ORIGIN (origen del panel)',
      });
    }
    if (value.STORAGE_DRIVER !== 's3') return;
    const s3Vars = [
      'S3_ENDPOINT',
      'S3_REGION',
      'S3_BUCKET',
      'S3_ACCESS_KEY_ID',
      'S3_SECRET_ACCESS_KEY',
    ];
    for (const name of s3Vars) {
      if (!value[name])
        ctx.addIssue({
          code: 'custom',
          path: [name],
          message: 'Obligatoria con STORAGE_DRIVER=s3',
        });
    }
  });

const parsed = schema.safeParse({ ...process.env, ...railwayDbEnv(process.env) });

if (!parsed.success) {
  const problems = parsed.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`);
  throw new Error(`Variables de entorno inválidas (${envFile}):\n${problems.join('\n')}`);
}

export const env = Object.freeze({ ...parsed.data, BACKEND_ROOT: backendRoot });
