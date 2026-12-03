import { withTransaction } from '../../config/db.js';
import { logger } from '../../config/logger.js';
import * as coloniaModel from '../../models/coloniaModel.js';
import { circlePolygon, isDegenerateZone, polygonCentroid } from '../../utils/geo.js';
import { record } from '../audit/auditService.js';
import { DEFAULT_RADIUS_M, findCandidates } from '../geo/nominatim.js';

/**
 * New zone for a colonia: the OpenStreetMap outline or point of an area with its name (never a
 * street that happens to share it), else a 300 m circle around the colonia's own center, which
 * is where the admin put it.
 */
async function replacementZone(colonia, lookup) {
  let candidates = [];
  try {
    candidates = (await lookup(colonia.name)).filter((c) => c.type === 'area');
  } catch (error) {
    logger.warn({ err: { message: error.message }, coloniaId: colonia.id }, 'zone repair lookup');
  }
  const withOutline = candidates.find((c) => c.outline);
  if (withOutline) return { zone: withOutline.outline, source: 'osm-polygon' };
  if (candidates[0]) {
    return { zone: circlePolygon(candidates[0].center, DEFAULT_RADIUS_M), source: 'osm-point' };
  }
  return {
    zone: circlePolygon(colonia.centroid.coordinates, DEFAULT_RADIUS_M),
    source: 'centroid',
  };
}

/**
 * Gives a real zone to every active colonia whose zone has (almost) no area or is a sliver. Safe to run many
 * times: colonias with a proper zone are not touched. Returns [{ id, name, source }].
 */
export async function repairDegenerateZones({ lookup = findCandidates } = {}) {
  const colonias = await coloniaModel.listAdmin();
  const repaired = [];
  for (const colonia of colonias) {
    if (!isDegenerateZone(colonia.zone)) continue;
    const { zone, source } = await replacementZone(colonia, lookup);
    await withTransaction(async (conn) => {
      await coloniaModel.update(conn, colonia.id, { zone, centroid: polygonCentroid(zone) });
      await record(conn, {
        userId: null,
        action: 'colonia.update',
        entityType: 'colonia',
        entityId: colonia.id,
        details: { fields: ['zone'], reason: 'zone_without_area', source },
      });
    });
    logger.info({ coloniaId: colonia.id, source }, 'colonia zone repaired');
    repaired.push({ id: colonia.id, name: colonia.name, source });
  }
  return repaired;
}
