// Guard for the development-only scripts (db:seed, demo:reset, simulate). They load demo data,
// wipe tables or write fake GPS positions, so they must never touch a database in real use.
import { env } from '../../src/config/env.js';
import * as demoSeedModel from '../../src/models/demoSeedModel.js';

export const DEMO_EMAIL_DOMAIN = 'demo.local';
export const ALLOW_REAL_DATA_FLAG = 'allow-real-data';

/**
 * Throws unless the database is a development one: not production and without real accounts
 * (any account outside @demo.local). `allowRealData` (--allow-real-data) skips the account check
 * on purpose, for example to test the simulator against your own trucks.
 */
export async function assertDevDatabase(script, { allowRealData = false } = {}) {
  if (env.NODE_ENV === 'production') {
    throw new Error(`${script} es solo para desarrollo; no se puede ejecutar en producción.`);
  }
  if (allowRealData) return;
  const real = await demoSeedModel.countRealAccounts(DEMO_EMAIL_DOMAIN);
  if (real > 0) {
    throw new Error(
      `${script} es solo para desarrollo y la base "${env.DB_NAME}" tiene ${real} cuenta(s) reales ` +
        `(fuera de @${DEMO_EMAIL_DOMAIN}). No se ejecutó nada.\n` +
        `Usa una base de desarrollo, o agrega --${ALLOW_REAL_DATA_FLAG} si de verdad quieres ` +
        'escribir datos de prueba en esta base.',
    );
  }
}
