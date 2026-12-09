import * as SecureStore from 'expo-secure-store';
import { getPublicConfig } from './config';

// City name, slogan and background photo come from the backend (.env → GET /config/public:
// CITY_NAME, APP_TAGLINE, CITY_BACKGROUND_URL). Nothing about the city is fixed in the app.
// The last values are kept on the phone so the next splash already shows them.

export const BRANDING_DEFAULTS = {
  cityName: 'Huauchinango',
  appTagline: 'Una ciudad más limpia',
  cityBackgroundUrl: null,
};

const CACHE_KEY = 'publicBranding';
const STARTUP_TIMEOUT_MS = 4000;

/** Branding from a /config/public answer; an empty tagline stays empty (it is hidden). */
export function brandingFrom(config) {
  if (!config) return BRANDING_DEFAULTS;
  const url = typeof config.cityBackgroundUrl === 'string' ? config.cityBackgroundUrl : '';
  return {
    cityName: config.cityName || BRANDING_DEFAULTS.cityName,
    appTagline:
      typeof config.appTagline === 'string' ? config.appTagline : BRANDING_DEFAULTS.appTagline,
    cityBackgroundUrl: /^https?:\/\//.test(url) ? url : null,
  };
}

export async function getCachedBranding() {
  try {
    const raw = await SecureStore.getItemAsync(CACHE_KEY);
    return raw ? brandingFrom(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

async function saveBranding(branding) {
  try {
    await SecureStore.setItemAsync(CACHE_KEY, JSON.stringify(branding));
  } catch {
    // Only a cache: the defaults are shown if it cannot be written.
  }
}

/**
 * Loads /config/public while the splash is up (no artificial wait): resolves with the config,
 * or null when the server does not answer within STARTUP_TIMEOUT_MS (the app still opens).
 */
export async function loadStartupConfig() {
  let timer;
  const timeout = new Promise((resolve) => {
    timer = setTimeout(() => resolve(null), STARTUP_TIMEOUT_MS);
  });
  try {
    const config = await Promise.race([getPublicConfig().catch(() => null), timeout]);
    if (config) await saveBranding(brandingFrom(config));
    return config;
  } finally {
    clearTimeout(timer);
  }
}
