import { env } from '../config/env.js';
import { MIN_APP_VERSION, PRIVACY_NOTICE_VERSION } from '../config/constants.js';
import { execute } from '../config/db.js';
import { lastJobRun } from '../jobs/index.js';
import { mapProvider, mapSatellite, mapView } from '../services/settings/mapView.js';
import { getPrivacyNotice } from '../services/settings/privacyNotice.js';

const HEALTH_TIMEOUT_MS = 2000;
// signalWatcher runs every 30 s; two minutes without a run means the jobs are stuck.
const JOBS_MAX_AGE_MS = 2 * 60 * 1000;

function withTimeout(promise, ms) {
  let timer;
  const timeout = new Promise((_resolve, reject) => {
    timer = setTimeout(() => reject(new Error('timeout')), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

export async function healthz(_req, res) {
  try {
    await withTimeout(execute('SELECT 1'), HEALTH_TIMEOUT_MS);
    return res.json({ status: 'ok', db: 'ok' });
  } catch {
    return res.status(503).json({ status: 'error', db: 'down' });
  }
}

/** Like healthz, but also requires the in-process jobs to have run recently. */
export async function readyz(_req, res, now = new Date()) {
  let db = 'ok';
  try {
    await withTimeout(execute('SELECT 1'), HEALTH_TIMEOUT_MS);
  } catch {
    db = 'down';
  }
  const lastRun = lastJobRun('signalWatcher');
  const jobs = lastRun && now - lastRun < JOBS_MAX_AGE_MS ? 'ok' : 'stale';

  if (db === 'ok' && jobs === 'ok') return res.json({ status: 'ok', db, jobs });
  return res.status(503).json({ status: 'error', db, jobs });
}

export function publicConfig(_req, res) {
  return res.json({
    mapStyleUrl: env.MAP_STYLE_URL,
    mapStyleDarkUrl: env.MAP_STYLE_DARK_URL,
    mapView: mapView(),
    mapSatellite: mapSatellite(),
    ...mapProvider(),
    privacyNoticeVersion: PRIVACY_NOTICE_VERSION,
    minAppVersion: MIN_APP_VERSION,
    cityName: env.CITY_NAME,
    appTagline: env.APP_TAGLINE,
    cityBackgroundUrl: env.CITY_BACKGROUND_URL ?? null,
  });
}

export async function privacyNotice(_req, res) {
  return res.json(await getPrivacyNotice());
}
