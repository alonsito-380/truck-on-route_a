import { importLibrary, setOptions } from '@googlemaps/js-api-loader';

// The Maps JavaScript API can only be configured once per page.
let loading = null;
let failed = false;
const failureListeners = new Set();

/**
 * Loads the Maps JavaScript API (Spanish labels, Mexico region) with the key from
 * /config/public. Resolves with google.maps once "maps" and "marker" are ready.
 */
export function loadGoogleMaps(key) {
  if (!loading) {
    // Google calls this global when the key is invalid or not allowed for this domain.
    window.gm_authFailure = () => {
      failed = true;
      for (const listener of failureListeners) listener();
    };
    setOptions({ key, v: 'weekly', language: 'es', region: 'MX' });
    loading = Promise.all([importLibrary('maps'), importLibrary('marker')]).then(
      () => window.google.maps,
    );
  }
  return loading;
}

/** Subscribes to a key failure (wrong key, domain not allowed, billing off). */
export function onGoogleMapsFailure(listener) {
  if (failed) listener();
  failureListeners.add(listener);
  return () => failureListeners.delete(listener);
}

/** maxBounds [[w, s], [e, n]] (MapLibre order) → Google LatLngBoundsLiteral. */
export const toLatLngBounds = ([[west, south], [east, north]]) => ({ west, south, east, north });

/** GeoJSON Polygon/LineString coordinates → Google paths. */
export const ringToPath = (ring) => ring.map(([lng, lat]) => ({ lat, lng }));
