import { cssInterop, useColorScheme } from 'nativewind';
import { useCallback, useEffect, useRef } from 'react';
import { useReducedMotion } from 'react-native-reanimated';
import { WebView } from 'react-native-webview';
import { MAP_HTML } from '../assets/map/mapHtml.generated';
import { useThemeColors } from '../hooks/useThemePreference';

cssInterop(WebView, { className: 'style' });

const SOURCE = { html: MAP_HTML };
// Theme and base style go first so the overlays are painted with the right colors.
const FIRST_COMMANDS = ['setTheme', 'setStyle'];

/**
 * MapLibre map inside a WebView (works in Expo Go). Props are declarative: each change becomes
 * a command for assets/map/map.template.html. Commands sent before the page is ready are
 * queued, keeping only the latest of each type.
 */
export function MapWebView({
  styleUrl,
  styleDarkUrl,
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
  const colors = useThemeColors();
  const reduceMotion = useReducedMotion();
  const isDark = useColorScheme().colorScheme === 'dark';

  const send = useCallback((type, payload) => {
    const script = `window.handleCommand && window.handleCommand(${JSON.stringify({ type, payload })}); true;`;
    if (ready.current) webview.current?.injectJavaScript(script);
    else pending.current.set(type, script);
  }, []);

  useEffect(() => send('setTheme', { colors, reduceMotion }), [send, colors, reduceMotion]);
  useEffect(
    () => send('setStyle', { url: isDark && styleDarkUrl ? styleDarkUrl : styleUrl, offline }),
    [send, styleUrl, styleDarkUrl, isDark, offline],
  );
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
    <WebView
      ref={webview}
      source={SOURCE}
      originWhitelist={['*']}
      onMessage={onMessage}
      javaScriptEnabled
      domStorageEnabled
      setSupportMultipleWindows={false}
      accessibilityLabel={accessibilityLabel}
      className={className}
    />
  );
}
