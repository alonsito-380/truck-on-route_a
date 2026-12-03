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
