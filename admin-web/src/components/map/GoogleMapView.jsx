import { useEffect, useId, useRef, useState } from 'react';
import { TerraDrawGoogleMapsAdapter } from 'terra-draw-google-maps-adapter';
import { MapTypeToggle } from './MapTypeToggle';
import { positioned } from './mapStyles';
import { loadGoogleMaps, ringToPath, toLatLngBounds } from './googleMaps';

const token = (name) =>
  getComputedStyle(document.documentElement).getPropertyValue(`--color-${name}`).trim();

const STATUS_TOKEN = { on_route: 'primary', no_signal: 'warning' };
const STATUS_LABEL = {
  on_route: 'en ruta',
  no_signal: 'sin señal',
  out_of_service: 'fuera de servicio',
  idle: 'sin ruta',
};
const TRUCK_PATH =
  'M20 8h-3V4H3c-1.1 0-2 .9-2 2v11h2c0 1.66 1.34 3 3 3s3-1.34 3-3h6c0 1.66 1.34 3 3 3s3-1.34 3-3h2v-5l-3-4zM6 18.5c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5zm13.5-9 1.96 2.5H17V9.5h2.5zm-1.5 9c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5z';

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Truck marker: a colored disc with the truck icon and the economic number underneath. */
function truckElement(truck) {
  const root = document.createElement('div');
  root.className = 'truck-marker';
  root.innerHTML = `
    <span class="truck-marker__pulse"></span>
    <span class="truck-marker__disc">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="${TRUCK_PATH}"/></svg>
    </span>
    <span class="truck-marker__label"></span>`;
  updateTruckElement(root, truck);
  return root;
}

function updateTruckElement(root, truck) {
  const status = truck.displayStatus ?? 'idle';
  const color = token(STATUS_TOKEN[status] ?? 'neutral');
  root.style.setProperty('--truck-color', color);
  root.dataset.status = status;
  root.querySelector('.truck-marker__label').textContent = truck.economicNumber;
  root.setAttribute(
    'aria-label',
    `Camión ${truck.economicNumber}, ${STATUS_LABEL[status] ?? status}`,
  );
}

/** Takes a marker off the map. */
function detach(marker) {
  cancelAnimationFrame(marker.__frame);
  marker.map = null;
}

/** Moves a marker smoothly to its new position (or at once with reduced motion). */
function animateTo(marker, to) {
  cancelAnimationFrame(marker.__frame);
  const from = marker.position;
  if (!from || reducedMotion()) {
    marker.position = to;
    return;
  }
  const fromLat = typeof from.lat === 'function' ? from.lat() : from.lat;
  const fromLng = typeof from.lng === 'function' ? from.lng() : from.lng;
  const start = performance.now();
  const step = (now) => {
    const t = Math.min((now - start) / 1000, 1);
    const ease = 1 - (1 - t) ** 3;
    marker.position = {
      lat: fromLat + (to.lat - fromLat) * ease,
      lng: fromLng + (to.lng - fromLng) * ease,
    };
    if (t < 1) marker.__frame = requestAnimationFrame(step);
  };
  marker.__frame = requestAnimationFrame(step);
}

/**
 * Google Maps (Maps JavaScript API) version of the panel map: same props as MapLibreMapView.
 * Opens on the municipality view, cannot leave maxBounds, has Mapa/Satélite, draws zones and
 * routes as overlays and the trucks as animated markers. Editors get a terra-draw adapter
 * through onMapReady.
 */
export function GoogleMapView({
  config,
  scheme,
  zones = [],
  routes = [],
  trucks = [],
  onMapReady,
  className = 'h-full w-full',
}) {
  const rawId = useId();
  const elementId = `gmap-${rawId.replace(/[^a-zA-Z0-9]/g, '')}`;
  const container = useRef(null);
  const mapRef = useRef(null);
  const overlays = useRef({ zones: [], routes: [] });
  const markers = useRef(new Map());
  const [ready, setReady] = useState(false);
  const [satellite, setSatellite] = useState(false);
  const onMapReadyRef = useRef(onMapReady);
  useEffect(() => {
    onMapReadyRef.current = onMapReady;
  }, [onMapReady]);

  useEffect(() => {
    let cancelled = false;
    const view = config.mapView;
    loadGoogleMaps(config.googleMapsApiKey).then((maps) => {
      if (cancelled || !container.current) return;
      const map = new maps.Map(container.current, {
        center: view.center,
        zoom: view.zoom,
        mapId: config.googleMapsMapId,
        colorScheme: scheme === 'dark' ? maps.ColorScheme.DARK : maps.ColorScheme.LIGHT,
        restriction: { latLngBounds: toLatLngBounds(view.maxBounds), strictBounds: false },
        mapTypeControl: false,
        streetViewControl: false,
        fullscreenControl: true,
        clickableIcons: false,
        // Like MapLibre's cooperativeGestures: Ctrl + wheel zooms, the wheel scrolls the page.
        gestureHandling: 'cooperative',
      });
      mapRef.current = map;
      maps.event.addListenerOnce(map, 'idle', () => {
        if (cancelled) return;
        setReady(true);
        onMapReadyRef.current?.({
          provider: 'google',
          createAdapter: () =>
            new TerraDrawGoogleMapsAdapter({ lib: maps, map, coordinatePrecision: 9 }),
          fitBounds: (box) => map.fitBounds(toLatLngBounds(box), 48),
          onClick: (handler) => {
            const listener = map.addListener('click', (event) =>
              handler([event.latLng.lng(), event.latLng.lat()]),
            );
            return () => listener.remove();
          },
        });
      });
    });
    const currentMarkers = markers.current;
    const currentOverlays = overlays.current;
    return () => {
      cancelled = true;
      for (const marker of currentMarkers.values()) detach(marker);
      currentMarkers.clear();
      for (const shape of [...currentOverlays.zones, ...currentOverlays.routes]) shape.setMap(null);
      mapRef.current = null;
    };
  }, [config, scheme]);

  useEffect(() => {
    mapRef.current?.setMapTypeId(satellite ? 'hybrid' : 'roadmap');
  }, [ready, satellite]);

  useEffect(() => {
    const maps = window.google?.maps;
    if (!ready || !maps) return;
    for (const shape of overlays.current.zones) shape.setMap(null);
    const color = token('primary');
    overlays.current.zones = zones
      .filter((z) => z.zone)
      .map(
        (z) =>
          new maps.Polygon({
            map: mapRef.current,
            paths: z.zone.coordinates.map(ringToPath),
            fillColor: color,
            fillOpacity: 0.15,
            strokeColor: color,
            strokeOpacity: 0.7,
            strokeWeight: 2,
            clickable: false,
          }),
      );
  }, [ready, zones]);

  useEffect(() => {
    const maps = window.google?.maps;
    if (!ready || !maps) return;
    for (const shape of overlays.current.routes) shape.setMap(null);
    const accent = token('accent');
    overlays.current.routes = routes
      .filter((r) => r.path)
      .flatMap((r) => {
        const path = ringToPath(r.path.coordinates);
        // A wide white casing under the colored line keeps it readable on satellite imagery.
        return [
          new maps.Polyline({
            map: mapRef.current,
            path,
            strokeColor: token('on-brand'),
            strokeOpacity: 0.9,
            strokeWeight: 9,
            clickable: false,
          }),
          new maps.Polyline({
            map: mapRef.current,
            path,
            strokeColor: accent,
            strokeOpacity: 1,
            strokeWeight: 5,
            clickable: false,
          }),
        ];
      });
  }, [ready, routes]);

  useEffect(() => {
    const maps = window.google?.maps;
    if (!ready || !maps) return;
    const seen = new Set();
    for (const truck of trucks) {
      if (!truck.position) continue;
      seen.add(truck.id);
      const position = { lat: truck.position.lat, lng: truck.position.lng };
      const existing = markers.current.get(truck.id);
      if (existing) {
        updateTruckElement(existing.content, truck);
        animateTo(existing, position);
      } else {
        const marker = new maps.marker.AdvancedMarkerElement({
          map: mapRef.current,
          position,
          content: truckElement(truck),
          title: `Camión ${truck.economicNumber}`,
        });
        markers.current.set(truck.id, marker);
      }
    }
    for (const [id, marker] of markers.current) {
      if (!seen.has(id)) {
        detach(marker);
        markers.current.delete(id);
      }
    }
  }, [ready, trucks]);

  return (
    <div className={`${positioned(className)} min-h-[320px] ${className}`}>
      <div
        id={elementId}
        ref={container}
        className="absolute inset-0"
        role="region"
        aria-label="Mapa"
      />
      <MapTypeToggle satellite={satellite} onChange={setSatellite} />
    </div>
  );
}
