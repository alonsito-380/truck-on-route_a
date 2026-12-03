// Finds a colonia of Huauchinango by name in OpenStreetMap (Nominatim), following its usage
// policy: a User-Agent that names the app, at most 1 request per second for the whole server,
// and every answer stored in geocode_cache so the same name is never searched twice.
// https://operations.osmfoundation.org/policies/nominatim/
import { env } from '../../config/env.js';
import { logger } from '../../config/logger.js';
import { AppError } from '../../middlewares/errorHandler.js';
import * as geocodeCache from '../../models/geocodeCacheModel.js';
import { normalizeQuery } from '../../models/coloniaModel.js';
import { MIN_ZONE_AREA_M2, circlePolygon, makePoint, polygonAreaM2 } from '../../utils/geo.js';
import { mapView } from '../settings/mapView.js';

export const DEFAULT_RADIUS_M = 300;
export const MIN_RADIUS_M = 100;
export const MAX_RADIUS_M = 1000;
const MIN_REQUEST_GAP_MS = 1100;
const TIMEOUT_MS = 10000;
const MAX_RESULTS = 5;
const CITY = 'Huauchinango, Puebla, México';

let queue = Promise.resolve();
let lastRequestAt = 0;

/** Runs `fn` after the previous Nominatim request, never sooner than 1.1 s after it. */
function throttled(fn) {
  const run = queue.then(async () => {
    const wait = lastRequestAt + MIN_REQUEST_GAP_MS - Date.now();
    if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
    try {
      return await fn();
    } finally {
      lastRequestAt = Date.now();
    }
  });
  queue = run.catch(() => {});
  return run;
}

/** For tests: forget the last request time. */
export function resetThrottle() {
  queue = Promise.resolve();
  lastRequestAt = 0;
}

const round6 = (value) => Math.round(Number(value) * 1e6) / 1e6;

/** Exterior ring with rounded coordinates, without repeated vertices, closed. */
function cleanRing(ring) {
  const points = [];
  for (const [lng, lat] of ring) {
    const point = [round6(lng), round6(lat)];
    const prev = points[points.length - 1];
    if (!prev || prev[0] !== point[0] || prev[1] !== point[1]) points.push(point);
  }
  const [first, last] = [points[0], points[points.length - 1]];
  if (first && (first[0] !== last[0] || first[1] !== last[1])) points.push(first);
  return points;
}

/**
 * The colonia outline from a Nominatim geojson: the largest polygon, holes removed, or null.
 * A polygon with almost no area is a mapping mistake and counts as a point.
 */
export function outlineFrom(geojson) {
  let rings = [];
  if (geojson?.type === 'Polygon') rings = [geojson.coordinates[0]];
  if (geojson?.type === 'MultiPolygon') rings = geojson.coordinates.map((p) => p[0]);
  const polygons = rings
    .map((ring) => ({ type: 'Polygon', coordinates: [cleanRing(ring)] }))
    .filter((p) => p.coordinates[0].length >= 4)
    .map((p) => ({ polygon: p, area: polygonAreaM2(p) }))
    .filter((p) => p.area >= MIN_ZONE_AREA_M2)
    .sort((a, b) => b.area - a.area);
  return polygons[0]?.polygon ?? null;
}

// OpenStreetMap classes that describe an area people live in (a colonia, barrio, fraccionamiento).
const AREA_CATEGORIES = new Set(['place', 'boundary', 'landuse']);

/** 'area' for a colonia-like place, 'street' for a road with that name, else 'other'. */
export function placeType(item) {
  const category = item.category ?? item.class;
  if (AREA_CATEGORIES.has(category)) return 'area';
  if (category === 'highway') return 'street';
  return 'other';
}

const TYPE_ORDER = { area: 0, other: 1, street: 2 };

/** What is cached: { id, label, type, center: [lng, lat], outline: Polygon | null }. */
function toCandidate(item) {
  return {
    id: `${item.osm_type ?? 'place'}/${item.osm_id ?? item.place_id}`,
    label: item.display_name,
    type: placeType(item),
    center: [round6(item.lon), round6(item.lat)],
    outline: outlineFrom(item.geojson),
  };
}

/** Areas first, then other places, streets last (a street only gives the admin a hint). */
const byType = (a, b) => TYPE_ORDER[a.type] - TYPE_ORDER[b.type];

async function requestNominatim(q) {
  const [[west, south], [east, north]] = mapView().maxBounds;
  const url = new URL('/search', env.NOMINATIM_URL);
  url.search = new URLSearchParams({
    q,
    format: 'jsonv2',
    polygon_geojson: '1',
    // ~5 m simplification keeps the outline light without changing its shape.
    polygon_threshold: '0.00005',
    countrycodes: 'mx',
    viewbox: `${west},${north},${east},${south}`,
    bounded: '1',
    limit: String(MAX_RESULTS),
    'accept-language': 'es',
  }).toString();
  const response = await throttled(() =>
    fetch(url, {
      headers: { 'User-Agent': env.NOMINATIM_USER_AGENT, Accept: 'application/json' },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    }),
  );
  if (!response.ok) throw new Error(`Nominatim respondió ${response.status}`);
  const items = await response.json();
  return Array.isArray(items) ? items.map(toCandidate).sort(byType) : [];
}

/** Candidates for a colonia name, from the cache or from Nominatim (then cached). */
export async function findCandidates(name) {
  // v2: the cached candidates carry their type (area, street, other).
  const key = `colonia:v2:${normalizeQuery(name)}`;
  const cached = await geocodeCache.find(key);
  if (cached) return cached;
  let candidates;
  try {
    candidates = await requestNominatim(`${name.trim()}, ${CITY}`);
    // Some colonias are mapped without the city in their address: try the bare name, still
    // limited to the Huauchinango box.
    if (candidates.length === 0) candidates = await requestNominatim(name.trim());
  } catch (error) {
    logger.warn({ err: { message: error.message } }, 'nominatim lookup failed');
    throw new AppError(
      503,
      'GEOCODER_UNAVAILABLE',
      'No pudimos consultar OpenStreetMap. Intenta de nuevo o marca el centro en el mapa.',
    );
  }
  await geocodeCache.save(key, candidates);
  return candidates;
}

/**
 * Zone for a candidate: its outline when OpenStreetMap has one, otherwise a circle of radiusM
 * around its point.
 */
export function toResult(candidate, radiusM = DEFAULT_RADIUS_M) {
  const hasOutline = Boolean(candidate.outline);
  return {
    id: candidate.id,
    label: candidate.label,
    type: candidate.type,
    kind: hasOutline ? 'polygon' : 'point',
    center: makePoint(...candidate.center),
    zone: hasOutline ? candidate.outline : circlePolygon(candidate.center, radiusM),
    radiusM: hasOutline ? null : radiusM,
  };
}

/** Lookup used by the panel: [{ id, label, type, kind, center, zone, radiusM }]. */
export async function lookupColonia(name, radiusM = DEFAULT_RADIUS_M) {
  const candidates = await findCandidates(name);
  return candidates.map((candidate) => toResult(candidate, radiusM));
}
