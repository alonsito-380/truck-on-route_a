import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { z } from 'zod';

const backendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const envFile = process.env.NODE_ENV === 'test' ? '.env.test' : '.env';
dotenv.config({ path: path.join(backendRoot, envFile), quiet: true });

// Empty strings in .env files are treated as "not set".
const optional = (schema) => z.preprocess((v) => (v === '' ? undefined : v), schema.optional());
const required = (schema) => z.preprocess((v) => (v === '' ? undefined : v), schema);
const secret = required(z.string().min(32, 'Debe tener al menos 32 caracteres'));

const schema = z.object({
  NODE_ENV: required(z.enum(['development', 'test', 'production'])),
  PORT: required(z.coerce.number().int().positive()),
  APP_TIMEZONE: required(z.string()),
  DB_HOST: required(z.string()),
  DB_PORT: required(z.coerce.number().int().positive()),
  DB_NAME: required(z.string()),
  DB_USER: required(z.string()),
  DB_PASSWORD: z.string().default(''),
  DB_POOL_LIMIT: required(z.coerce.number().int().positive()),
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
  MAP_STYLE_URL: required(z.url()),
  MAP_STYLE_DARK_URL: required(z.url()),
  ADMIN_WEB_ORIGIN: required(z.url()),
  DEMO_GPS_DEVICE_KEY: optional(z.string()),
  DEMO_USER_PASSWORD: optional(z.string()),
  LOG_LEVEL: required(z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])),
});

const parsed = schema.safeParse(process.env);

if (!parsed.success) {
  const problems = parsed.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`);
  throw new Error(`Variables de entorno inválidas (${envFile}):\n${problems.join('\n')}`);
}

export const env = Object.freeze({ ...parsed.data, BACKEND_ROOT: backendRoot });
