import * as coloniaModel from '../../models/coloniaModel.js';
import * as routeModel from '../../models/routeModel.js';

const TTL_MS = 60 * 1000;
const cache = new Map();

/**
 * Route with path, colonias and their zones, cached for a minute because it is read for every
 * GPS position. US2 calls invalidate() when the admin edits a route.
 */
export async function getRoute(routeId, now = Date.now()) {
  const hit = cache.get(routeId);
  if (hit && now - hit.at < TTL_MS) return hit.route;
  const route = await routeModel.findWithColonias(routeId);
  if (route) {
    const zones = await coloniaModel.findZonesForRoute(routeId);
    route.colonias = route.colonias.map((c) => ({ ...c, zone: zones.get(c.id) }));
  }
  cache.set(routeId, { route, at: now });
  return route;
}

export function invalidate(routeId) {
  cache.delete(routeId);
}

export function clearRouteCache() {
  cache.clear();
}
