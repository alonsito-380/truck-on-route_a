import { z } from 'zod';

// GeoJSON uses [lng, lat]. MySQL reads it with ST_GeomFromGeoJSON(?) (SRID 4326 by default)
// and returns it with ST_AsGeoJSON(column).
const EARTH_RADIUS_M = 6371008.8;

const lng = z.number().min(-180).max(180);
const lat = z.number().min(-90).max(90);
const position = z.tuple([lng, lat]);

const closedRing = z
  .array(position)
  .min(4)
  .refine((ring) => {
    const [first, last] = [ring[0], ring[ring.length - 1]];
    return first[0] === last[0] && first[1] === last[1];
  }, 'El polígono debe cerrarse en el mismo punto donde empieza');

export const pointSchema = z.object({ type: z.literal('Point'), coordinates: position });

export const lineStringSchema = z.object({
  type: z.literal('LineString'),
  coordinates: z.array(position).min(2),
});

export const polygonSchema = z.object({
  type: z.literal('Polygon'),
  coordinates: z.array(closedRing).min(1),
});

export function makePoint(lngValue, latValue) {
  return { type: 'Point', coordinates: [Number(lngValue), Number(latValue)] };
}

/** Serializes a GeoJSON geometry for ST_GeomFromGeoJSON(?). */
export function toGeoJsonText(geometry) {
  return JSON.stringify(geometry);
}

/** mysql2 may return ST_AsGeoJSON either parsed (JSON type) or as text. */
export function fromDbGeoJson(value) {
  if (value == null) return null;
  return typeof value === 'string' ? JSON.parse(value) : value;
}

const toRadians = (degrees) => (degrees * Math.PI) / 180;

/** Great-circle distance in meters between two [lng, lat] positions. */
export function haversineMeters([lng1, lat1], [lng2, lat2]) {
  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(a));
}

const round6 = (value) => Math.round(value * 1e6) / 1e6;

/**
 * Circle of `radiusM` meters around a [lng, lat] center, as a closed GeoJSON Polygon with
 * `steps` vertices (flat-earth approximation, exact enough for a neighborhood).
 */
export function circlePolygon([lng, lat], radiusM, steps = 32) {
  const dLat = (radiusM / EARTH_RADIUS_M) * (180 / Math.PI);
  const dLng = dLat / Math.cos(toRadians(lat));
  const ring = [];
  for (let i = 0; i < steps; i += 1) {
    const angle = (2 * Math.PI * i) / steps;
    ring.push([round6(lng + dLng * Math.cos(angle)), round6(lat + dLat * Math.sin(angle))]);
  }
  ring.push(ring[0]);
  return { type: 'Polygon', coordinates: [ring] };
}

// A colonia zone smaller than this cannot hold a street: it was drawn or saved by mistake.
export const MIN_ZONE_AREA_M2 = 500;
// Compactness (4π·area / perimeter²) is 1 for a circle and ~0.08 for a 1:37 strip. Below it the
// zone is a sliver: a closed line with no real width (e.g. "5 de octubre").
export const MIN_ZONE_COMPACTNESS = 0.08;

/** Area in m² of a polygon's exterior ring (shoelace on a local flat projection). */
export function polygonAreaM2(polygon) {
  const ring = polygon?.coordinates?.[0] ?? [];
  if (ring.length < 4) return 0;
  const lat0 = toRadians(ring[0][1]);
  const project = ([x, y]) => [
    toRadians(x) * EARTH_RADIUS_M * Math.cos(lat0),
    toRadians(y) * EARTH_RADIUS_M,
  ];
  let sum = 0;
  for (let i = 0; i < ring.length - 1; i += 1) {
    const [x1, y1] = project(ring[i]);
    const [x2, y2] = project(ring[i + 1]);
    sum += x1 * y2 - x2 * y1;
  }
  return Math.abs(sum) / 2;
}

/** Length in meters of a polygon's exterior ring. */
export function polygonPerimeterM(polygon) {
  const ring = polygon?.coordinates?.[0] ?? [];
  let total = 0;
  for (let i = 1; i < ring.length; i += 1) total += haversineMeters(ring[i - 1], ring[i]);
  return total;
}

/** True when a zone has (almost) no area or is a sliver with no real width. */
export function isDegenerateZone(polygon) {
  const area = polygonAreaM2(polygon);
  if (area < MIN_ZONE_AREA_M2) return true;
  const perimeter = polygonPerimeterM(polygon);
  return (4 * Math.PI * area) / perimeter ** 2 < MIN_ZONE_COMPACTNESS;
}

/**
 * Average of the exterior ring vertices. MySQL's ST_Centroid does not support geographic SRIDs,
 * and for neighborhood-sized polygons this is a good enough point to center the map.
 */
export function polygonCentroid(polygon) {
  const ring = polygon.coordinates[0].slice(0, -1);
  const sum = ring.reduce((acc, [x, y]) => [acc[0] + x, acc[1] + y], [0, 0]);
  return makePoint(sum[0] / ring.length, sum[1] / ring.length);
}
