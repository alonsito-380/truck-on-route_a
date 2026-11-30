// Where the panel finds the API and Socket.IO, from VITE_API_URL (fixed at build time).
// - Relative ("/api/v1", the default): same origin, through Vite's proxy or Caddy.
// - Absolute ("https://backend.up.railway.app" or ".../api/v1"): the backend on another domain,
//   e.g. on Railway; Socket.IO then connects to that domain too.
const API_PREFIX = '/api/v1';

/** Base URL for fetch(), always ending in /api/v1 when an absolute URL has no path. */
export function apiBaseUrl(raw) {
  const value = (raw || API_PREFIX).trim().replace(/\/+$/, '');
  if (!/^https?:\/\//i.test(value)) return value || API_PREFIX;
  const url = new URL(value);
  return url.pathname === '/' ? `${url.origin}${API_PREFIX}` : value;
}

/** Socket.IO target: "/" (same origin) or the backend's origin. */
export function socketUrl(raw) {
  const base = apiBaseUrl(raw);
  return /^https?:\/\//i.test(base) ? new URL(base).origin : '/';
}

export const API_BASE_URL = apiBaseUrl(import.meta.env.VITE_API_URL);
export const SOCKET_URL = socketUrl(import.meta.env.VITE_API_URL);
