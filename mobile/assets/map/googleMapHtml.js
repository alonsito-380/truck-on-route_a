// Google Maps page for the WebView (Maps JavaScript API), same command protocol as
// map.template.html (MapLibre): setTheme, setView, setStyle, setBase, setRoute, setZones,
// setTruck, setHome, setMe, enablePinDrag, fitBounds, flyTo; it posts ready, tap, pinMoved and error.
// The key is a browser key restricted by HTTP referrer: MapWebView loads this page with the
// API URL as baseUrl, so that origin must be allowed in Google Cloud (docs/google-maps.md).

const TRUCK_PATH =
  'M20 8h-3V4H3c-1.1 0-2 .9-2 2v11h2c0 1.66 1.34 3 3 3s3-1.34 3-3h6c0 1.66 1.34 3 3 3s3-1.34 3-3h2v-5l-3-4zM6 18.5c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5zm13.5-9 1.96 2.5H17V9.5h2.5zm-1.5 9c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5z';

/** JSON for a <script>: "</" is escaped so the data cannot close the tag. */
const embed = (value) => JSON.stringify(value).replace(/<\//g, '<\\/');

export function googleMapHtml({ apiKey, mapId, view, dark }) {
  // Built by hand: React Native's URLSearchParams is incomplete.
  const params = Object.entries({
    key: apiKey,
    v: 'weekly',
    language: 'es',
    region: 'MX',
    libraries: 'marker',
    loading: 'async',
    callback: 'initMap',
  })
    .map(([name, value]) => `${name}=${encodeURIComponent(value)}`)
    .join('&');
  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no" />
<style>
  html, body, #map { margin: 0; padding: 0; width: 100%; height: 100%; }
  body { background: ${dark ? '#0D1510' : '#F3F7F3'}; font-family: sans-serif; }
  .truck { position: relative; width: 44px; height: 44px; transform: translateY(50%); }
  .truck .disc { position: absolute; inset: 0; border-radius: 50%; border: 3px solid #fff;
    box-sizing: border-box; display: flex; align-items: center; justify-content: center;
    box-shadow: 0 2px 8px rgba(0,0,0,.35); background: var(--c); }
  .truck .disc svg { width: 24px; height: 24px; fill: #fff; }
  .truck .pulse { position: absolute; inset: 0; border-radius: 50%; background: var(--c); opacity: 0; }
  .truck.moving .pulse { animation: pulse 2s ease-out infinite; }
  .truck .arrow { position: absolute; left: 50%; top: -9px; width: 0; height: 0; margin-left: -6px;
    border-left: 6px solid transparent; border-right: 6px solid transparent;
    border-bottom: 9px solid var(--c); transform-origin: 6px 31px; }
  .truck .label { position: absolute; left: 52px; top: 50%; transform: translateY(-50%);
    display: flex; align-items: center; gap: 6px; white-space: nowrap; padding: 6px 12px;
    border-radius: 999px; background: #fff; color: #16211a; font: 700 14px sans-serif;
    box-shadow: 0 1px 4px rgba(0,0,0,.3); }
  .truck .label i { width: 10px; height: 10px; border-radius: 50%; background: var(--c); }
  .me { width: 18px; height: 18px; border-radius: 50%; background: #1a73e8; border: 3px solid #fff;
    box-sizing: border-box; box-shadow: 0 0 0 7px rgba(26,115,232,.25), 0 1px 4px rgba(0,0,0,.4);
    transform: translateY(50%); }
  .home svg { width: 36px; height: 36px; filter: drop-shadow(0 1px 2px rgba(0,0,0,.4)); }
  @keyframes pulse { 0% { transform: scale(1); opacity: .45; } 100% { transform: scale(2.3); opacity: 0; } }
</style>
</head>
<body>
<div id="map"></div>
<script>
  const VIEW = ${embed(view)};
  const MAP_ID = ${embed(mapId || 'DEMO_MAP_ID')};
  const DARK = ${dark ? 'true' : 'false'};
  const TRUCK_PATH = ${embed(TRUCK_PATH)};
  const post = (type, payload) =>
    window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify({ type, payload }));
  window.gm_authFailure = () => post('error', { code: 'GOOGLE_AUTH', message: 'Llave de Google Maps rechazada' });

  const state = {
    colors: { primary: '#1B6B3A', accent: '#2E8B4E', route: '#2BD35F', warning: '#7A4A00', neutral: '#5F6660', 'on-surface': '#1A1C1A', background: '#F4F6F4' },
    reduceMotion: false, route: null, zones: null, truck: null, home: null, pinDrag: false, base: 'streets',
  };
  let map = null;
  let zoneShapes = [];
  let routeShapes = [];
  let truckMarker = null;
  let homeMarker = null;
  let frame = null;
  const queue = [];

  const toPath = (ring) => ring.map(([lng, lat]) => ({ lat, lng }));
  const boundsLiteral = ([[west, south], [east, north]]) => ({ west, south, east, north });
  const statusColor = (status) =>
    ({ on_route: state.colors.primary, no_signal: state.colors.warning })[status] || state.colors.neutral;

  function drawZones() {
    zoneShapes.forEach((s) => s.setMap(null));
    zoneShapes = (state.zones || []).map((zone) => new google.maps.Polygon({
      map, paths: zone.coordinates.map(toPath), clickable: false,
      fillColor: state.colors.primary, fillOpacity: 0.15,
      strokeColor: state.colors.primary, strokeOpacity: 0.7, strokeWeight: 2,
    }));
  }
  function drawRoute() {
    routeShapes.forEach((s) => s.setMap(null));
    routeShapes = [];
    if (!state.route) return;
    const path = toPath(state.route.coordinates);
    routeShapes = [
      new google.maps.Polyline({ map, path, clickable: false, strokeColor: state.colors.route || state.colors.accent, strokeOpacity: 0.3, strokeWeight: 16 }),
      new google.maps.Polyline({ map, path, clickable: false, strokeColor: state.colors.route || state.colors.accent, strokeOpacity: 1, strokeWeight: 6 }),
    ];
  }
  function truckContent(truck) {
    const el = document.createElement('div');
    el.className = 'truck';
    el.innerHTML = '<span class="pulse"></span><span class="arrow"></span><span class="disc"><svg viewBox="0 0 24 24"><path d="' + TRUCK_PATH + '"/></svg></span><span class="label"><i></i><b></b></span>';
    return el;
  }
  function styleTruck(el, truck) {
    el.style.setProperty('--c', statusColor(truck.status));
    el.classList.toggle('moving', truck.status === 'on_route' && !state.reduceMotion);
    const arrow = el.querySelector('.arrow');
    arrow.style.display = truck.heading == null ? 'none' : 'block';
    arrow.style.transform = 'rotate(' + (truck.heading || 0) + 'deg)';
    // Label next to the truck ("Camión en ruta"): text, never color alone.
    el.querySelector('.label b').textContent =
      ({ on_route: 'Camión en ruta', no_signal: 'Sin señal', out_of_service: 'Fuera de servicio' })[truck.status] || 'Camión';
  }
  function moveTruck(to) {
    cancelAnimationFrame(frame);
    const from = truckMarker.position;
    const fromLat = typeof from.lat === 'function' ? from.lat() : from.lat;
    const fromLng = typeof from.lng === 'function' ? from.lng() : from.lng;
    if (state.reduceMotion) { truckMarker.position = to; return; }
    const start = performance.now();
    const step = (now) => {
      const t = Math.min((now - start) / 1000, 1);
      const e = 1 - Math.pow(1 - t, 3);
      truckMarker.position = { lat: fromLat + (to.lat - fromLat) * e, lng: fromLng + (to.lng - fromLng) * e };
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
  }
  function renderTruck() {
    const truck = state.truck;
    if (!truck) {
      if (truckMarker) truckMarker.map = null;
      truckMarker = null;
      return;
    }
    const position = { lat: truck.lat, lng: truck.lng };
    if (!truckMarker) {
      truckMarker = new google.maps.marker.AdvancedMarkerElement({
        map, position, content: truckContent(truck), title: 'Camión de recolección', zIndex: 10,
      });
    } else {
      moveTruck(position);
    }
    styleTruck(truckMarker.content, truck);
  }
  function homeContent() {
    const el = document.createElement('div');
    el.className = 'home';
    el.innerHTML = '<svg viewBox="0 0 24 24"><path fill="' + state.colors['on-surface'] + '" stroke="#fff" stroke-width="1" d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5a2.5 2.5 0 0 1 0-5 2.5 2.5 0 0 1 0 5z"/></svg>';
    return el;
  }
  function renderHome() {
    if (homeMarker) homeMarker.map = null;
    homeMarker = null;
    if (!state.home) return;
    homeMarker = new google.maps.marker.AdvancedMarkerElement({
      map, position: { lat: state.home.lat, lng: state.home.lng }, content: homeContent(),
      gmpDraggable: state.pinDrag, title: 'Tu domicilio',
    });
    homeMarker.addListener('dragend', () => {
      const p = homeMarker.position;
      const lat = typeof p.lat === 'function' ? p.lat() : p.lat;
      const lng = typeof p.lng === 'function' ? p.lng() : p.lng;
      state.home = { lat, lng };
      post('pinMoved', { lng, lat });
    });
  }

  let meMarker = null;
  function renderMe() {
    if (!state.me) { if (meMarker) meMarker.map = null; meMarker = null; return; }
    const position = { lat: state.me.lat, lng: state.me.lng };
    if (meMarker) { meMarker.position = position; return; }
    const el = document.createElement('div');
    el.className = 'me';
    meMarker = new google.maps.marker.AdvancedMarkerElement({
      map, position, content: el, title: 'Mi ubicación', zIndex: 5,
    });
  }

  const commands = {
    setTheme({ colors, reduceMotion }) {
      state.colors = Object.assign({}, state.colors, colors);
      state.reduceMotion = Boolean(reduceMotion);
      drawZones(); drawRoute(); renderTruck(); renderHome();
    },
    setView({ center, zoom, maxBounds }) {
      map.setOptions({ restriction: maxBounds ? { latLngBounds: boundsLiteral(maxBounds), strictBounds: false } : null });
      map.moveCamera({ center, zoom });
    },
    setStyle() {},
    setBase(base) {
      state.base = base;
      map.setMapTypeId(base === 'satellite' ? 'hybrid' : 'roadmap');
    },
    setRoute(route) { state.route = route; drawRoute(); },
    setZones(zones) { state.zones = zones; drawZones(); },
    setTruck(truck) { state.truck = truck; renderTruck(); },
    setHome(home) { state.home = home; renderHome(); },
    setMe(me) { state.me = me; renderMe(); },
    enablePinDrag(enabled) { state.pinDrag = Boolean(enabled); renderHome(); },
    fitBounds({ bounds, padding = 48 }) { map.fitBounds(boundsLiteral(bounds), padding); },
    flyTo({ lng, lat, zoom = 16 }) { map.moveCamera({ center: { lat, lng }, zoom }); },
  };
  window.handleCommand = (message) => {
    if (!map) { queue.push(message); return; }
    try {
      commands[message.type] && commands[message.type](message.payload);
    } catch (error) {
      post('error', { message: String((error && error.message) || error) });
    }
  };

  window.initMap = () => {
    map = new google.maps.Map(document.getElementById('map'), {
      center: VIEW.center, zoom: VIEW.zoom, mapId: MAP_ID,
      colorScheme: DARK ? google.maps.ColorScheme.DARK : google.maps.ColorScheme.LIGHT,
      restriction: { latLngBounds: boundsLiteral(VIEW.maxBounds), strictBounds: false },
      disableDefaultUI: true, zoomControl: false, clickableIcons: false, gestureHandling: 'greedy',
    });
    map.addListener('click', (event) => post('tap', { lng: event.latLng.lng(), lat: event.latLng.lat() }));
    google.maps.event.addListenerOnce(map, 'idle', () => {
      queue.splice(0).forEach(window.handleCommand);
      post('ready');
    });
  };
</script>
<script async src="https://maps.googleapis.com/maps/api/js?${params}"></script>
</body>
</html>`;
}
