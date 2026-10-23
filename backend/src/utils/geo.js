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

/**
 * Average of the exterior ring vertices. MySQL's ST_Centroid does not support geographic SRIDs,
 * and for neighborhood-sized polygons this is a good enough point to center the map.
 */
export function polygonCentroid(polygon) {
  const ring = polygon.coordinates[0].slice(0, -1);
  const sum = ring.reduce((acc, [x, y]) => [acc[0] + x, acc[1] + y], [0, 0]);
  return makePoint(sum[0] / ring.length, sum[1] / ring.length);
}
