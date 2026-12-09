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
  COOPERATIVE_LOCALE,
  applyLightContrast,
  applySpanishLabels,
  positioned,
  FALLBACK_DARK_STYLE_URL,
  FALLBACK_STYLE_URL,
  FALLBACK_VIEW,
  addMissingImage,
  setSatelliteVisible,
} from './mapStyles';

maplibregl.setWorkerUrl(workerUrl);

// Stable empty default, so the data effects do not re-run on every render.
const NONE = [];

/** Sets a GeoJSON source's data only if the current style has it (a style reload drops it). */
const setSourceData = (map, id, data) => map?.getSource(id)?.setData(data);

const FILL = { position: 'absolute', inset: 0 };

const EMPTY = { type: 'FeatureCollection', features: [] };

/**
 * Reads a design token (CSS variable) so map colors follow the theme without duplicating hex.
 * Tailwind 4 only emits @theme variables that some class uses (--color-accent is not, in the
 * light theme), and MapLibre rejects "" as a color, so a missing token falls back to primary.
 */
const readVar = (name) =>
  getComputedStyle(document.documentElement).getPropertyValue(`--color-${name}`).trim();
const token = (name) => readVar(name) || readVar('primary') || '#1b6b3a';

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
 * through onMapReady. The map follows its container's size (ResizeObserver) and always keeps a
 * minimum height, so a parent with only min-height never leaves it at 0px.
 */
export function MapLibreMapView({
  zones = NONE,
  routes = NONE,
  trucks = NONE,
  onMapReady,
  className = 'h-full w-full',
}) {
  const container = useRef(null);
  const mapRef = useRef(null);
  const styleUrlRef = useRef(null);
  const onMapReadyRef = useRef(onMapReady);
  const [styleLoaded, setStyleLoaded] = useState(false);
  const [satellite, setSatellite] = useState(false);
  const satelliteRef = useRef(false);
  const { data: config, isError } = usePublicConfig();
  const scheme = useColorScheme();
  const ready = Boolean(config) || isError;
  const styleUrl =
    scheme === 'dark'
      ? config?.mapStyleDarkUrl || FALLBACK_DARK_STYLE_URL
      : config?.mapStyleUrl || FALLBACK_STYLE_URL;
  const view = config?.mapView ?? FALLBACK_VIEW;
  const satelliteSource = config?.mapSatellite?.tilesUrl ? config.mapSatellite : null;
  const satelliteSourceRef = useRef(satelliteSource);

  useEffect(() => {
    onMapReadyRef.current = onMapReady;
    satelliteSourceRef.current = satelliteSource;
  });

  // Creates the map once, when the config has arrived (or failed: then the fallbacks are used).
  useEffect(() => {
    if (!ready || mapRef.current) return undefined;
    const map = new maplibregl.Map({
      container: container.current,
      style: styleUrl,
      center: [view.center.lng, view.center.lat],
      zoom: view.zoom,
      maxBounds: view.maxBounds,
      attributionControl: { compact: false, customAttribution: '© OpenStreetMap contributors' },
      // The wheel scrolls the page; Ctrl + wheel (two fingers on phones) moves the map.
      cooperativeGestures: true,
      locale: COOPERATIVE_LOCALE,
    });
    styleUrlRef.current = styleUrl;
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
    // MapLibre 6 resolves missing sprites through this callback ('styleimagemissing' listeners
    // can no longer supply the image); the event stays as a fallback for older builds.
    if (typeof map.setMissingStyleImageResolver === 'function') {
      map.setMissingStyleImageResolver((id) => addMissingImage(map, id));
    }
    map.on('styleimagemissing', (event) => addMissingImage(map, event.id));
    map.on('style.load', () => {
      applySpanishLabels(map);
      applyLightContrast(map);
      if (satelliteSourceRef.current) {
        addSatelliteLayer(map, satelliteSourceRef.current, satelliteRef.current);
        setSatelliteVisible(map, satelliteRef.current);
      }
      addLayers(map);
      setStyleLoaded(true);
    });
    map.once('load', () =>
      onMapReadyRef.current?.({
        provider: 'maplibre',
        createAdapter: () => new TerraDrawMapLibreGLAdapter({ map }),
        fitBounds: (box) => map.fitBounds(box, { padding: 48, duration: 0, maxZoom: 16 }),
        // Clicks on the map as [lng, lat]; returns a function that stops listening.
        onClick: (handler) => {
          const listener = (event) => handler([event.lngLat.lng, event.lngLat.lat]);
          map.on('click', listener);
          return () => map.off('click', listener);
        },
      }),
    );
    const observer = new ResizeObserver(() => map.resize());
    observer.observe(container.current);
    mapRef.current = map;
    return () => {
      observer.disconnect();
      map.remove();
      mapRef.current = null;
      styleUrlRef.current = null;
      setStyleLoaded(false);
    };
    // The map is built once; style changes go through the effect below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  // Theme change: a full style reload (diff: false), so 'style.load' fires again and the
  // satellite, zone, route and truck layers are added back to the new style.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || styleUrlRef.current === styleUrl) return;
    styleUrlRef.current = styleUrl;
    setStyleLoaded(false);
    map.setStyle(styleUrl, { diff: false });
  }, [styleUrl]);

  useEffect(() => {
    satelliteRef.current = satellite;
    if (styleLoaded) setSatelliteVisible(mapRef.current, satellite);
  }, [styleLoaded, satellite]);

  useEffect(() => {
    if (styleLoaded) setSourceData(mapRef.current, 'zones', zonesToGeoJson(zones));
  }, [styleLoaded, zones]);
  useEffect(() => {
    if (styleLoaded) setSourceData(mapRef.current, 'routes', routesToGeoJson(routes));
  }, [styleLoaded, routes]);
  useEffect(() => {
    if (styleLoaded) setSourceData(mapRef.current, 'trucks', trucksToGeoJson(trucks));
  }, [styleLoaded, trucks]);

  return (
    <div className={`${positioned(className)} min-h-[320px] ${className}`}>
      {/* Inline position: maplibre-gl.css gives .maplibregl-map position: relative, which beat
          the absolute inset-0 classes and left the container (and the map) at 0px tall. */}
      <div ref={container} style={FILL} role="region" aria-label="Mapa" />
      {satelliteSource ? <MapTypeToggle satellite={satellite} onChange={setSatellite} /> : null}
    </div>
  );
}
