import { AppError } from '../../middlewares/errorHandler.js';
import * as coloniaModel from '../../models/coloniaModel.js';
import { computeColoniaSpan, lengthMeters } from '../eta/routeGeometry.js';
import { routeThrough } from '../geo/osrm.js';

const midpoint = ([x1, y1], [x2, y2]) => [(x1 + x2) / 2, (y1 + y2) / 2];

/**
 * Stops for the route: the center of each colonia in order. A single colonia gets two extra
 * stops halfway between its center and its edge, so the truck crosses it instead of standing
 * on one point.
 */
export function waypointsFor(colonias) {
  if (colonias.length === 1) {
    const [colonia] = colonias;
    const center = colonia.centroid.coordinates;
    const ring = colonia.zone.coordinates[0];
    const far = ring[Math.floor((ring.length - 1) / 2)];
    return [midpoint(center, ring[0]), center, midpoint(center, far)];
  }
  return colonias.map((c) => c.centroid.coordinates);
}

/**
 * Generates the path of a route through the given colonias (ids in visiting order). Returns
 * { path, pathLengthM, source: 'osrm' | 'straight', warnings } where warnings tell the admin
 * that OSRM did not answer or that the path misses a colonia. Nothing is saved here.
 */
export async function generatePath(coloniaIds) {
  const found = new Map((await coloniaModel.findManyWithZone(coloniaIds)).map((c) => [c.id, c]));
  const missing = coloniaIds.find((id) => !found.has(id));
  if (missing !== undefined) {
    throw new AppError(422, 'BUSINESS_RULE', `La colonia ${missing} no existe o fue dada de baja`);
  }
  const colonias = coloniaIds.map((id) => found.get(id));
  const { path, source } = await routeThrough(waypointsFor(colonias));

  const warnings = [];
  if (source === 'straight') warnings.push({ code: 'ROUTER_UNAVAILABLE' });
  for (const colonia of colonias) {
    if (!computeColoniaSpan(path, colonia.zone)) {
      warnings.push({ code: 'COLONIA_NOT_CROSSED', coloniaId: colonia.id });
    }
  }
  return { path, pathLengthM: Math.round(lengthMeters(path)), source, warnings };
}
