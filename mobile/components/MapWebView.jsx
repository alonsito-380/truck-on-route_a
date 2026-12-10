import { cssInterop, useColorScheme } from 'nativewind';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { WebView } from 'react-native-webview';
import { googleMapHtml } from '../assets/map/googleMapHtml';
import { MAP_HTML } from '../assets/map/mapHtml.generated';
import { API_URL } from '../services/api';
import { useThemeColors } from '../hooks/useThemePreference';
import { Icon } from './ui/Icon';

cssInterop(WebView, { className: 'style' });

const MAPLIBRE_SOURCE = { html: MAP_HTML };
// Theme, initial view and base style go first so the overlays are painted with the right colors
// and the map never shows the wrong place.
const FIRST_COMMANDS = ['setTheme', 'setView', 'setStyle'];

/** Pill button that switches between the street map and the satellite imagery. */
function BaseLayerToggle({ base, onChange, top = 12 }) {
  const satellite = base === 'satellite';
  return (
    <Pressable
      onPress={() => onChange(satellite ? 'streets' : 'satellite')}
      accessibilityRole="button"
      accessibilityLabel={satellite ? 'Ver mapa de calles' : 'Ver vista satélite'}
      style={{ top }}
      className="absolute left-3 min-h-touch flex-row items-center gap-2 rounded-full bg-surface px-4 shadow-md active:bg-surface-variant dark:shadow-none"
    >
      <Icon name={satellite ? 'map' : 'satellite'} className="text-primary" />
      <Text className="font-sans-bold text-caption text-on-surface">
        {satellite ? 'Calles' : 'Satélite'}
      </Text>
    </Pressable>
  );
}

/**
 * Map inside a WebView (works in Expo Go): Google Maps (Maps JavaScript API) when
 * /config/public says mapProvider "google", MapLibre/OpenFreeMap otherwise. If Google rejects
 * the key, or the phone is offline, it switches to MapLibre so the map never disappears.
 */
export function MapWebView(props) {
  const { config, offline = false } = props;
  const [googleFailed, setGoogleFailed] = useState(false);
  const isDark = useColorScheme().colorScheme === 'dark';
  const useGoogle =
    config?.mapProvider === 'google' &&
    Boolean(config.googleMapsApiKey) &&
    Boolean(config.mapView) &&
    !offline &&
    !googleFailed;
  const source = useMemo(
    () =>
      useGoogle
        ? {
            html: googleMapHtml({
              apiKey: config.googleMapsApiKey,
              mapId: config.googleMapsMapId,
              view: config.mapView,
              dark: isDark,
            }),
            // The Referer of the Google requests: allowed in the key's restrictions.
            baseUrl: API_URL,
          }
        : MAPLIBRE_SOURCE,
    [useGoogle, config, isDark],
  );
  // A new page needs every command again: remount when the page changes.
  const pageKey = useGoogle ? `google-${isDark ? 'dark' : 'light'}` : 'maplibre';
  return (
    <MapPage
      key={pageKey}
      {...props}
      source={source}
      onGoogleFailure={useGoogle ? () => setGoogleFailed(true) : undefined}
    />
  );
}

/**
 * One map page inside a WebView. Props are declarative: each change becomes
 * a command for assets/map/map.template.html. Commands sent before the page is ready are
 * queued, keeping only the latest of each type. `config` is GET /config/public: map styles,
 * the municipality view (center, zoom, maxBounds) and the satellite layer.
 */
function MapPage({
  source,
  onGoogleFailure,
  config,
  offline = false,
  route = null,
  zones = null,
  truck = null,
  home = null,
  pinDrag = false,
  bounds = null,
  onTap,
  onPinMoved,
  className = 'flex-1',
  accessibilityLabel = 'Mapa',
  controlsTop = 12,
  base: controlledBase,
  me = null,
  centerOn = null,
}) {
  const webview = useRef(null);
  const ready = useRef(false);
  const pending = useRef(new Map());
  // `base` given by the screen (its own "capas" button) or this page's pill toggle.
  const [ownBase, setBase] = useState('streets');
  const base = controlledBase ?? ownBase;
  const colors = useThemeColors();
  const reduceMotion = useReducedMotion();
  const isDark = useColorScheme().colorScheme === 'dark';
  const styleUrl = isDark && config?.mapStyleDarkUrl ? config.mapStyleDarkUrl : config?.mapStyleUrl;
  const view = config?.mapView ?? null;
  const satellite = config?.mapSatellite ?? null;

  const send = useCallback((type, payload) => {
    const script = `window.handleCommand && window.handleCommand(${JSON.stringify({ type, payload })}); true;`;
    if (ready.current) webview.current?.injectJavaScript(script);
    else pending.current.set(type, script);
  }, []);

  useEffect(() => send('setTheme', { colors, reduceMotion }), [send, colors, reduceMotion]);
  useEffect(() => {
    if (view) send('setView', view);
  }, [send, view]);
  useEffect(
    () => send('setStyle', { url: styleUrl, offline, satellite }),
    [send, styleUrl, offline, satellite],
  );
  useEffect(() => send('setBase', base), [send, base]);
  useEffect(() => send('setRoute', route), [send, route]);
  useEffect(() => send('setZones', zones), [send, zones]);
  useEffect(() => send('setTruck', truck), [send, truck]);
  useEffect(() => send('setHome', home), [send, home]);
  // Blue dot of the citizen's position (it stays on the phone) and "centrar en mí".
  useEffect(() => send('setMe', me), [send, me]);
  useEffect(() => {
    if (centerOn) send('flyTo', { lng: centerOn.lng, lat: centerOn.lat, zoom: 16 });
  }, [send, centerOn]);
  useEffect(() => send('enablePinDrag', pinDrag), [send, pinDrag]);
  useEffect(() => {
    if (bounds) send('fitBounds', { bounds });
  }, [send, bounds]);

  const onMessage = useCallback(
    (event) => {
      let message;
      try {
        message = JSON.parse(event.nativeEvent.data);
      } catch {
        return;
      }
      if (message.type === 'ready') {
        ready.current = true;
        const queued = pending.current;
        const types = [
          ...FIRST_COMMANDS.filter((type) => queued.has(type)),
          ...[...queued.keys()].filter((type) => !FIRST_COMMANDS.includes(type)),
        ];
        for (const type of types) webview.current?.injectJavaScript(queued.get(type));
        queued.clear();
      } else if (message.type === 'tap') {
        onTap?.(message.payload);
      } else if (message.type === 'pinMoved') {
        onPinMoved?.(message.payload);
      } else if (message.type === 'error' && message.payload?.code === 'GOOGLE_AUTH') {
        onGoogleFailure?.();
      }
    },
    [onTap, onPinMoved, onGoogleFailure],
  );

  return (
    <View className={className}>
      <WebView
        ref={webview}
        source={source}
        originWhitelist={['*']}
        onMessage={onMessage}
        javaScriptEnabled
        domStorageEnabled
        setSupportMultipleWindows={false}
        accessibilityLabel={accessibilityLabel}
        className="flex-1"
      />
      {satellite && !offline && controlledBase === undefined ? (
        <BaseLayerToggle base={base} onChange={setBase} top={controlsTop} />
      ) : null}
    </View>
  );
}
