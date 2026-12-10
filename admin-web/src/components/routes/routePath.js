const EARTH_RADIUS_M = 6371008.8;
const toRadians = (degrees) => (degrees * Math.PI) / 180;

/** Length in meters of a GeoJSON LineString. */
export function pathLengthM(path) {
  const points = path?.coordinates ?? [];
  let total = 0;
  for (let i = 1; i < points.length; i += 1) {
    const [lng1, lat1] = points[i - 1];
    const [lng2, lat2] = points[i];
    const a =
      Math.sin(toRadians(lat2 - lat1) / 2) ** 2 +
      Math.cos(toRadians(lat1)) *
        Math.cos(toRadians(lat2)) *
        Math.sin(toRadians(lng2 - lng1) / 2) ** 2;
    total += 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(a));
  }
  return total;
}

/** "850 m" or "3.4 km". */
export function formatDistance(path) {
  const meters = pathLengthM(path);
  return meters < 1000 ? `${Math.round(meters)} m` : `${(meters / 1000).toFixed(1)} km`;
}

/** Moves the item at `from` to `to` (reordering the colonias of a route). */
export function moveItem(list, from, to) {
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

// Box of the route sketch in the list cards (RouteSketch.jsx).
export const SKETCH = { width: 120, height: 44 };
const WIDTH = SKETCH.width;
const HEIGHT = SKETCH.height;
const PAD = 5;

/**
 * Points of a GeoJSON LineString fitted into the sketch box, keeping its shape (longitude is
 * scaled by the cosine of the latitude, as on the map). Null without at least two points.
 */
export function sketchPoints(path) {
  const coords = path?.coordinates;
  if (!Array.isArray(coords) || coords.length < 2) return null;
  const midLat = coords.reduce((sum, [, lat]) => sum + lat, 0) / coords.length;
  const kx = Math.cos((midLat * Math.PI) / 180);
  const xs = coords.map(([lng]) => lng * kx);
  const ys = coords.map(([, lat]) => lat);
  const [minX, maxX, minY, maxY] = [
    Math.min(...xs),
    Math.max(...xs),
    Math.min(...ys),
    Math.max(...ys),
  ];
  const span = Math.max(maxX - minX, maxY - minY, 1e-9);
  const scale = Math.min(
    (WIDTH - 2 * PAD) / (maxX - minX || span),
    (HEIGHT - 2 * PAD) / (maxY - minY || span),
  );
  const offsetX = (WIDTH - (maxX - minX) * scale) / 2;
  const offsetY = (HEIGHT - (maxY - minY) * scale) / 2;
  return xs.map((x, i) => [
    Number((offsetX + (x - minX) * scale).toFixed(1)),
    Number((HEIGHT - offsetY - (ys[i] - minY) * scale).toFixed(1)),
  ]);
}
