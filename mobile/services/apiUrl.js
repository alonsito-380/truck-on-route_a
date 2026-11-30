import Constants from 'expo-constants';

// Port of the backend on the development computer (backend/.env PORT).
export const DEV_API_PORT = 3000;

const IPV4 = /^\d{1,3}(\.\d{1,3}){3}$/;

/**
 * Backend URL for the app:
 * 1. EXPO_PUBLIC_API_URL when it is set (always wins), e.g. https://<backend>.up.railway.app;
 *    a trailing "/" or "/api/v1" is removed because api.js adds /api/v1 itself;
 * 2. in development, the computer that serves Metro: Expo Go reaches the bundler at
 *    hostUri ("192.168.1.20:8081"), and the backend runs on that same computer, so the app
 *    follows the Wi-Fi IP without editing mobile/.env;
 * 3. otherwise http://localhost:3000 (emulator on the same computer).
 * A tunnel host (npx expo start --tunnel) is not an IP and cannot reach the backend port, so it
 * is ignored and EXPO_PUBLIC_API_URL must be set instead.
 */
export function resolveApiUrl({ envUrl, hostUri, isDev }) {
  const fixed = envUrl
    ?.trim()
    .replace(/\/+$/, '')
    .replace(/\/api\/v1$/, '');
  if (fixed) return fixed;
  const host = hostUri?.split(':')[0];
  if (isDev && host && (IPV4.test(host) || host === 'localhost')) {
    return `http://${host}:${DEV_API_PORT}`;
  }
  return `http://localhost:${DEV_API_PORT}`;
}

export function currentApiUrl() {
  return resolveApiUrl({
    envUrl: process.env.EXPO_PUBLIC_API_URL,
    hostUri: Constants.expoConfig?.hostUri,
    isDev: typeof __DEV__ !== 'undefined' && __DEV__,
  });
}
