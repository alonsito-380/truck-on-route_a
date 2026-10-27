import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import { useEffect, useRef, useState } from 'react';
import { useColorScheme } from '../../hooks/useColorScheme';
import { usePublicConfig } from '../../hooks/usePublicConfig';

maplibregl.setWorkerUrl(workerUrl);

const EMPTY = { type: 'FeatureCollection', features: [] };
const DEFAULT_CENTER = [-99.1332, 19.4326];

/** Reads a design token (CSS variable) so map colors follow the theme without duplicating hex. */
const token = (name) =>
  getComputedStyle(document.documentElement).getPropertyValue(`--color-${name}`).trim();

const zonesToGeoJson = (zones) => ({
  type: 'FeatureCollection',
  features: zones.map((z) => ({
    type: 'Feature',
    geometry: z.zone,
    properties: { id: z.id, name: z.name },
  })),
});

const routesToGeoJson = (routes) => ({
  type: 'FeatureCollection',
  features: routes.map((r) => ({ type: 'Feature', geometry: r.path, properties: { id: r.id } })),
});

const trucksToGeoJson = (trucks) => ({
  type: 'FeatureCollection',
  features: trucks
    .filter((t) => t.position)
    .map((t) => ({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [t.position.lng, t.position.lat] },
      properties: { id: t.id, label: t.economicNumber, status: t.displayStatus },
    })),
});

function addLayers(map) {
  map.addSource('zones', { type: 'geojson', data: EMPTY });
  map.addSource('routes', { type: 'geojson', data: EMPTY });
  map.addSource('trucks', { type: 'geojson', data: EMPTY });
  map.addLayer({
    id: 'zones-fill',
    type: 'fill',
    source: 'zones',
    paint: { 'fill-color': token('primary'), 'fill-opacity': 0.15 },
  });
  map.addLayer({
    id: 'zones-line',
    type: 'line',
    source: 'zones',
    paint: { 'line-color': token('primary'), 'line-width': 2, 'line-opacity': 0.6 },
  });
  map.addLayer({
    id: 'routes-line',
    type: 'line',
    source: 'routes',
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': token('accent'), 'line-width': 5 },
  });
  map.addLayer({
    id: 'trucks-circle',
    type: 'circle',
    source: 'trucks',
    paint: {
      'circle-radius': 12,
      'circle-stroke-width': 3,
      'circle-stroke-color': token('surface'),
      'circle-color': [
        'match',
        ['get', 'status'],
        'on_route',
        token('primary'),
        'no_signal',
        token('warning'),
        token('neutral'),
      ],
    },
  });
  map.addLayer({
    id: 'trucks-label',
    type: 'symbol',
    source: 'trucks',
    layout: { 'text-field': ['get', 'label'], 'text-offset': [0, 1.6], 'text-size': 14 },
    paint: {
      'text-color': token('on-surface'),
      'text-halo-color': token('surface'),
      'text-halo-width': 2,
    },
  });
}

/**
 * MapLibre map for the panel with zones, routes and trucks colored by status (with an
 * OpenStreetMap attribution). Editors receive the map instance through onMapReady.
 */
export function MapView({
  zones = [],
  routes = [],
  trucks = [],
  onMapReady,
  className = 'h-full w-full',
}) {
  const container = useRef(null);
  const mapRef = useRef(null);
  const [styleLoaded, setStyleLoaded] = useState(false);
  const { data: config } = usePublicConfig();
  const scheme = useColorScheme();
  const styleUrl = scheme === 'dark' ? config?.mapStyleDarkUrl : config?.mapStyleUrl;

  useEffect(() => {
    if (!styleUrl) return undefined;
    if (mapRef.current) {
      setStyleLoaded(false);
      mapRef.current.setStyle(styleUrl);
      return undefined;
    }
    const map = new maplibregl.Map({
      container: container.current,
      style: styleUrl,
      center: DEFAULT_CENTER,
      zoom: 13,
      attributionControl: { compact: false, customAttribution: '© OpenStreetMap contributors' },
    });
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
    map.on('style.load', () => {
      addLayers(map);
      setStyleLoaded(true);
    });
    map.once('load', () => onMapReady?.(map));
    mapRef.current = map;
    return undefined;
  }, [styleUrl, onMapReady]);

  useEffect(
    () => () => {
      mapRef.current?.remove();
      mapRef.current = null;
    },
    [],
  );

  useEffect(() => {
    if (styleLoaded) mapRef.current.getSource('zones').setData(zonesToGeoJson(zones));
  }, [styleLoaded, zones]);
  useEffect(() => {
    if (styleLoaded) mapRef.current.getSource('routes').setData(routesToGeoJson(routes));
  }, [styleLoaded, routes]);
  useEffect(() => {
    if (styleLoaded) mapRef.current.getSource('trucks').setData(trucksToGeoJson(trucks));
  }, [styleLoaded, trucks]);

  return <div ref={container} className={className} role="region" aria-label="Mapa" />;
}
