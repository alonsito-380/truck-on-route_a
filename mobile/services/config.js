import { api } from './api';

let cached = null;

/** Public configuration (map styles, privacy notice version), fetched once per app run. */
export async function getPublicConfig() {
  cached ??= api.get('/config/public', { auth: false }).catch((error) => {
    cached = null;
    throw error;
  });
  return cached;
}
