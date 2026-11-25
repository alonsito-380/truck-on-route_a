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
