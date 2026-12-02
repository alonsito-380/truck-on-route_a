// Base map helpers shared by the panel maps: Spanish labels and the satellite layer.

// Font available on the OpenFreeMap glyph server (the default MapLibre font is not).
export const LABEL_FONT = ['Noto Sans Regular'];

const SPANISH_NAME = ['coalesce', ['get', 'name:es'], ['get', 'name']];
const SATELLITE_LAYER = 'satellite-imagery';

/**
 * OpenFreeMap styles show the English name (name_en) when there is one ("Mexico City");
 * switch those labels to the Spanish name, or the local one.
 */
export function applySpanishLabels(map) {
  for (const layer of map.getStyle().layers ?? []) {
    const field = layer.layout?.['text-field'];
    if (field && JSON.stringify(field).includes('name_en')) {
      map.setLayoutProperty(layer.id, 'text-field', SPANISH_NAME);
    }
  }
}

/**
 * Adds the satellite imagery (Esri World Imagery by default) as a raster layer under the first
 * label layer: with it visible the map is a hybrid, imagery with the street names on top.
 * Switching is a visibility change, never setStyle, so drawing tools keep their layers.
 */
export function addSatelliteLayer(map, { tilesUrl, attribution }, visible) {
  if (map.getLayer(SATELLITE_LAYER)) return;
  map.addSource(SATELLITE_LAYER, {
    type: 'raster',
    tiles: [tilesUrl],
    tileSize: 256,
    maxzoom: 19,
    attribution,
  });
  const firstLabel = map.getStyle().layers?.find((layer) => layer.type === 'symbol')?.id;
  map.addLayer(
    {
      id: SATELLITE_LAYER,
      type: 'raster',
      source: SATELLITE_LAYER,
      layout: { visibility: visible ? 'visible' : 'none' },
    },
    firstLabel,
  );
}

export function setSatelliteVisible(map, visible) {
  if (map.getLayer(SATELLITE_LAYER)) {
    map.setLayoutProperty(SATELLITE_LAYER, 'visibility', visible ? 'visible' : 'none');
  }
}

/** 'relative' unless the caller already positions the map (e.g. absolute inset-0). */
export const positioned = (className) =>
  /(^|\s)(absolute|fixed)(\s|$)/.test(className) ? '' : 'relative';

// Used when /config/public is missing a value (or cannot be reached): OpenFreeMap liberty over
// Huauchinango at zoom 14, the same defaults as backend/.env.example.
export const FALLBACK_STYLE_URL = 'https://tiles.openfreemap.org/styles/liberty';
export const FALLBACK_DARK_STYLE_URL = 'https://tiles.openfreemap.org/styles/dark';
export const FALLBACK_VIEW = { center: { lat: 20.1767, lng: -98.0525 }, zoom: 14 };

// 1×1 transparent pixel for sprite images a style names but does not ship ("wood-pattern" in
// liberty), so MapLibre draws nothing there instead of warning on every tile.
const BLANK_IMAGE = { width: 1, height: 1, data: new Uint8Array(4) };

export function addMissingImage(map, id) {
  if (id && !map.hasImage(id)) map.addImage(id, BLANK_IMAGE);
}
