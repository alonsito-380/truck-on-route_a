import { env } from '../../config/env.js';

const KM_PER_DEGREE_LAT = 111.32;

/**
 * Initial map view shared by the app and the panel: the municipality center and zoom from .env,
 * and a box of MAP_MAX_BOUNDS_KM around the center that the map cannot leave.
 * maxBounds is [[west, south], [east, north]], as MapLibre expects.
 */
export function mapView({
  lat = env.MAP_CENTER_LAT,
  lng = env.MAP_CENTER_LNG,
  zoom = env.MAP_ZOOM,
  radiusKm = env.MAP_MAX_BOUNDS_KM,
} = {}) {
  const dLat = radiusKm / KM_PER_DEGREE_LAT;
  const dLng = radiusKm / (KM_PER_DEGREE_LAT * Math.cos((lat * Math.PI) / 180));
  const round = (value) => Math.round(value * 1e6) / 1e6;
  return {
    center: { lat, lng },
    zoom,
    maxBounds: [
      [round(lng - dLng), round(lat - dLat)],
      [round(lng + dLng), round(lat + dLat)],
    ],
  };
}

/** Raster satellite layer (Esri World Imagery by default) for the "Satélite" view. */
export function mapSatellite() {
  return { tilesUrl: env.MAP_SATELLITE_TILES_URL, attribution: env.MAP_SATELLITE_ATTRIBUTION };
}

/**
 * Which map the clients draw. Google Maps only when MAP_PROVIDER=google AND there is a key, so
 * a missing or removed key falls back to MapLibre/OpenFreeMap and the map never disappears.
 * The key is a browser key: it is public by design and must be restricted in Google Cloud
 * (docs/google-maps.md).
 */
export function mapProvider({
  provider = env.MAP_PROVIDER,
  key = env.GOOGLE_MAPS_API_KEY,
  mapId = env.GOOGLE_MAPS_MAP_ID,
} = {}) {
  if (provider === 'google' && key) {
    return {
      mapProvider: 'google',
      googleMapsApiKey: key,
      googleMapsMapId: mapId || 'DEMO_MAP_ID',
    };
  }
  return { mapProvider: 'maplibre', googleMapsApiKey: null, googleMapsMapId: null };
}
