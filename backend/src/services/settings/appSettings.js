import { DEFAULT_AVG_SPEED_KMH } from '../../config/constants.js';
import * as settingsModel from '../../models/settingsModel.js';

const CACHE_MS = 60 * 1000;
let cached = null;

/** Default truck speed (km/h) editable by the admin; cached for a minute. */
export async function getDefaultSpeedKmh(now = Date.now()) {
  if (cached && now - cached.at < CACHE_MS) return cached.value;
  const stored = Number(await settingsModel.get('default_avg_speed_kmh'));
  const value = Number.isFinite(stored) && stored > 0 ? stored : DEFAULT_AVG_SPEED_KMH;
  cached = { value, at: now };
  return value;
}

/** Called when the admin changes the settings (US2/Phase 12). */
export function clearSettingsCache() {
  cached = null;
}
