import { env } from '../config/env.js';
import { MIN_APP_VERSION, PRIVACY_NOTICE_VERSION } from '../config/constants.js';
import { execute } from '../config/db.js';
import { getPrivacyNotice } from '../services/settings/privacyNotice.js';

const HEALTH_TIMEOUT_MS = 2000;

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

export function publicConfig(_req, res) {
  return res.json({
    mapStyleUrl: env.MAP_STYLE_URL,
    mapStyleDarkUrl: env.MAP_STYLE_DARK_URL,
    privacyNoticeVersion: PRIVACY_NOTICE_VERSION,
    minAppVersion: MIN_APP_VERSION,
  });
}

export async function privacyNotice(_req, res) {
  return res.json(await getPrivacyNotice());
}
