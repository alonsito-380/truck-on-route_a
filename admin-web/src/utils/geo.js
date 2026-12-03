// Same circle as the backend (src/utils/geo.js): the preview of a colonia found as a point.
const EARTH_RADIUS_M = 6371008.8;
const round6 = (value) => Math.round(value * 1e6) / 1e6;

export const DEFAULT_RADIUS_M = 300;
export const MIN_RADIUS_M = 100;
export const MAX_RADIUS_M = 1000;

/** Circle of radiusM meters around [lng, lat] as a closed GeoJSON Polygon. */
export function circlePolygon([lng, lat], radiusM, steps = 32) {
  const dLat = (radiusM / EARTH_RADIUS_M) * (180 / Math.PI);
  const dLng = dLat / Math.cos((lat * Math.PI) / 180);
  const ring = [];
  for (let i = 0; i < steps; i += 1) {
    const angle = (2 * Math.PI * i) / steps;
    ring.push([round6(lng + dLng * Math.cos(angle)), round6(lat + dLat * Math.sin(angle))]);
  }
  ring.push(ring[0]);
  return { type: 'Polygon', coordinates: [ring] };
}
