import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import { useEffect, useRef, useState } from 'react';
import { TerraDrawMapLibreGLAdapter } from 'terra-draw-maplibre-gl-adapter';
import { useColorScheme } from '../../hooks/useColorScheme';
import { usePublicConfig } from '../../hooks/usePublicConfig';
import { MapTypeToggle } from './MapTypeToggle';
import {
  LABEL_FONT,
  addSatelliteLayer,
  applySpanishLabels,
  setSatelliteVisible,
} from './mapStyles';

maplibregl.setWorkerUrl(workerUrl);

const EMPTY = { type: 'FeatureCollection', features: [] };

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
    layout: {
      'text-field': ['get', 'label'],
      'text-font': LABEL_FONT,
      'text-offset': [0, 1.6],
      'text-size': 14,
    },
    paint: {
      'text-color': token('on-surface'),
      'text-halo-color': token('surface'),
      'text-halo-width': 2,
    },
  });
}

/**
 * MapLibre/OpenFreeMap map for the panel (used when there is no Google Maps key) with zones, routes and trucks colored by status (with an
 * OpenStreetMap attribution). It opens on the municipality view from /config/public, cannot
 * leave its maxBounds, and has a Calles/Satélite switch. Editors receive the map instance
 * through onMapReady.
 */
export function MapLibreMapView({
  zones = [],
  routes = [],
  trucks = [],
  onMapReady,
  className = 'h-full w-full',
}) {
  const container = useRef(null);
  const mapRef = useRef(null);
  const [styleLoaded, setStyleLoaded] = useState(false);
  const [satellite, setSatellite] = useState(false);
  const satelliteRef = useRef(false);
  const { data: config } = usePublicConfig();
  const scheme = useColorScheme();
  const styleUrl = scheme === 'dark' ? config?.mapStyleDarkUrl : config?.mapStyleUrl;
  const view = config?.mapView;
  const satelliteSource = config?.mapSatellite;

  useEffect(() => {
    if (!styleUrl || !view) return undefined;
    if (mapRef.current) {
      setStyleLoaded(false);
      mapRef.current.setStyle(styleUrl);
      return undefined;
    }
    const map = new maplibregl.Map({
      container: container.current,
      style: styleUrl,
      center: [view.center.lng, view.center.lat],
      zoom: view.zoom,
      maxBounds: view.maxBounds,
      attributionControl: { compact: false, customAttribution: '© OpenStreetMap contributors' },
    });
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
    map.on('style.load', () => {
      applySpanishLabels(map);
      if (satelliteSource) addSatelliteLayer(map, satelliteSource, satelliteRef.current);
      addLayers(map);
      setStyleLoaded(true);
    });
    map.once('load', () =>
      onMapReady?.({
        provider: 'maplibre',
        createAdapter: () => new TerraDrawMapLibreGLAdapter({ map }),
        fitBounds: (box) => map.fitBounds(box, { padding: 48, duration: 0, maxZoom: 16 }),
      }),
    );
    mapRef.current = map;
    return undefined;
  }, [styleUrl, view, satelliteSource, onMapReady]);

  useEffect(() => {
    satelliteRef.current = satellite;
    if (styleLoaded) setSatelliteVisible(mapRef.current, satellite);
  }, [styleLoaded, satellite]);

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

  return (
    <div className={`relative ${className}`}>
      <div ref={container} className="absolute inset-0" role="region" aria-label="Mapa" />
      {satelliteSource ? <MapTypeToggle satellite={satellite} onChange={setSatellite} /> : null}
    </div>
  );
}
