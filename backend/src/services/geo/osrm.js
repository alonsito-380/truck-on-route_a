// Builds a route path along the streets with OSRM (public server router.project-osrm.org,
// driving profile) through the center of each colonia, in the order the admin chose. When
// OSRM does not answer, the centers are joined with straight lines and a warning is returned.
import { env } from '../../config/env.js';
import { logger } from '../../config/logger.js';

const TIMEOUT_MS = 10000;
// The public demo server rejects long requests; 50 stops is far more than a route needs.
export const MAX_WAYPOINTS = 50;

const round6 = (value) => Math.round(Number(value) * 1e6) / 1e6;

function straightLine(waypoints) {
  return { type: 'LineString', coordinates: waypoints.map(([lng, lat]) => [lng, lat]) };
}

/** Removes consecutive repeated points (OSRM sometimes returns them). */
function dedupe(coordinates) {
  return coordinates.filter(
    (point, i) =>
      i === 0 || point[0] !== coordinates[i - 1][0] || point[1] !== coordinates[i - 1][1],
  );
}

/**
 * Path through the waypoints ([lng, lat] list, at least 2). Returns
 * { path: LineString, source: 'osrm' | 'straight' }.
 */
export async function routeThrough(waypoints) {
  const coords = waypoints.map(([lng, lat]) => `${round6(lng)},${round6(lat)}`).join(';');
  const url = new URL(`/route/v1/driving/${coords}`, env.OSRM_URL);
  url.search = new URLSearchParams({
    overview: 'full',
    geometries: 'geojson',
    steps: 'false',
  }).toString();
  try {
    const response = await fetch(url, {
      headers: { 'User-Agent': env.NOMINATIM_USER_AGENT, Accept: 'application/json' },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) throw new Error(`OSRM respondió ${response.status}`);
    const body = await response.json();
    const geometry = body?.routes?.[0]?.geometry;
    if (body?.code !== 'Ok' || geometry?.type !== 'LineString') {
      throw new Error(`OSRM sin ruta (${body?.code ?? 'respuesta vacía'})`);
    }
    const coordinates = dedupe(
      geometry.coordinates.map(([lng, lat]) => [round6(lng), round6(lat)]),
    );
    if (coordinates.length < 2) throw new Error('OSRM devolvió un recorrido vacío');
    return { path: { type: 'LineString', coordinates }, source: 'osrm' };
  } catch (error) {
    logger.warn({ err: { message: error.message } }, 'osrm route failed, using straight lines');
    return { path: straightLine(waypoints), source: 'straight' };
  }
}
