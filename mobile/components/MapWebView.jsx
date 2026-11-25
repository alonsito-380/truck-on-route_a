import { cssInterop, useColorScheme } from 'nativewind';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { WebView } from 'react-native-webview';
import { MAP_HTML } from '../assets/map/mapHtml.generated';
import { useThemeColors } from '../hooks/useThemePreference';
import { Icon } from './ui/Icon';

cssInterop(WebView, { className: 'style' });

const SOURCE = { html: MAP_HTML };
// Theme, initial view and base style go first so the overlays are painted with the right colors
// and the map never shows the wrong place.
const FIRST_COMMANDS = ['setTheme', 'setView', 'setStyle'];

/** Pill button that switches between the street map and the satellite imagery. */
function BaseLayerToggle({ base, onChange }) {
  const satellite = base === 'satellite';
  return (
    <Pressable
      onPress={() => onChange(satellite ? 'streets' : 'satellite')}
      accessibilityRole="button"
      accessibilityLabel={satellite ? 'Ver mapa de calles' : 'Ver vista satélite'}
      className="absolute left-3 top-3 min-h-touch flex-row items-center gap-2 rounded-full bg-surface px-4 shadow-md active:bg-surface-variant dark:shadow-none"
    >
      <Icon name={satellite ? 'map' : 'satellite'} className="text-primary" />
      <Text className="font-sans-bold text-caption text-on-surface">
        {satellite ? 'Calles' : 'Satélite'}
      </Text>
    </Pressable>
  );
}

/**
 * MapLibre map inside a WebView (works in Expo Go). Props are declarative: each change becomes
 * a command for assets/map/map.template.html. Commands sent before the page is ready are
 * queued, keeping only the latest of each type. `config` is GET /config/public: map styles,
 * the municipality view (center, zoom, maxBounds) and the satellite layer.
 */
export function MapWebView({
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
}) {
  const webview = useRef(null);
  const ready = useRef(false);
  const pending = useRef(new Map());
  const [base, setBase] = useState('streets');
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
      }
    },
    [onTap, onPinMoved],
  );

  return (
    <View className={className}>
      <WebView
        ref={webview}
        source={SOURCE}
        originWhitelist={['*']}
        onMessage={onMessage}
        javaScriptEnabled
        domStorageEnabled
        setSupportMultipleWindows={false}
        accessibilityLabel={accessibilityLabel}
        className="flex-1"
      />
      {satellite && !offline ? <BaseLayerToggle base={base} onChange={setBase} /> : null}
    </View>
  );
}
