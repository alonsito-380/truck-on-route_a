import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { MapWebView } from './MapWebView';
import { Icon } from './ui/Icon';

function boundsOf(zone) {
  const ring = zone?.coordinates?.[0];
  if (!ring?.length) return null;
  const lngs = ring.map(([lng]) => lng);
  const lats = ring.map(([, lat]) => lat);
  return [
    [Math.min(...lngs), Math.min(...lats)],
    [Math.max(...lngs), Math.max(...lats)],
  ];
}

/**
 * Map of the selected colonia: its zone, the route and the moving truck only when a truck is
 * assigned (FR-016, FR-017), and the home marker. The "Centrar" button fits the colonia again.
 */
export function TruckMap({ live, zone, home, config, offline, controlsTop = 16 }) {
  const [recenterCount, setRecenterCount] = useState(0);
  const tracking = live?.state === 'tracking';
  const position = tracking ? (live.truck?.position ?? null) : null;
  const truckStatus = tracking ? (live.truck?.displayStatus ?? null) : null;

  const zones = useMemo(() => (zone ? [zone] : null), [zone]);
  // A new bounds array on every recenter tells the map to fit the colonia again.
  const fit = useMemo(() => {
    const bounds = boundsOf(zone);
    return bounds ? { bounds, request: recenterCount } : null;
  }, [zone, recenterCount]);
  const truck = useMemo(
    () =>
      position
        ? {
            lat: position.lat,
            lng: position.lng,
            heading: position.heading ?? 0,
            status: truckStatus,
          }
        : null,
    [position, truckStatus],
  );
  const homePoint = useMemo(
    () =>
      home?.coordinates?.length === 2
        ? { lng: home.coordinates[0], lat: home.coordinates[1] }
        : null,
    [home],
  );

  return (
    <View className="flex-1">
      <MapWebView
        config={config}
        offline={offline}
        zones={zones}
        route={tracking ? (live.route?.path ?? null) : null}
        truck={truck}
        home={homePoint}
        bounds={fit?.bounds}
        accessibilityLabel="Mapa de tu colonia con el camión de recolección"
        controlsTop={controlsTop}
      />
      <Pressable
        onPress={() => setRecenterCount((count) => count + 1)}
        accessibilityRole="button"
        accessibilityLabel="Centrar en mi colonia"
        style={{ top: controlsTop }}
        className="absolute right-4 h-12 w-12 items-center justify-center rounded-full bg-surface shadow-md active:bg-surface-variant dark:shadow-none"
      >
        <Icon name="center-focus-strong" className="text-primary" />
      </Pressable>
    </View>
  );
}
