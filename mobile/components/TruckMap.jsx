import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { MapWebView } from './MapWebView';
import { Icon } from './ui/Icon';

function boundsOf(zone) {
  const ring = zone.coordinates[0];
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
export function TruckMap({ live, zone, home, config, offline }) {
  const [recenterCount, setRecenterCount] = useState(0);
  const tracking = live?.state === 'tracking';
  const position = tracking ? live.truck.position : null;
  const truckStatus = tracking ? live.truck.displayStatus : null;

  const zones = useMemo(() => (zone ? [zone] : null), [zone]);
  // A new bounds array on every recenter tells the map to fit the colonia again.
  const fit = useMemo(
    () => (zone ? { bounds: boundsOf(zone), request: recenterCount } : null),
    [zone, recenterCount],
  );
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
    () => (home ? { lng: home.coordinates[0], lat: home.coordinates[1] } : null),
    [home],
  );

  return (
    <View className="flex-1">
      <MapWebView
        styleUrl={config?.mapStyleUrl}
        styleDarkUrl={config?.mapStyleDarkUrl}
        offline={offline}
        zones={zones}
        route={tracking ? live.route.path : null}
        truck={truck}
        home={homePoint}
        bounds={fit?.bounds}
        accessibilityLabel="Mapa de tu colonia con el camión de recolección"
      />
      <Pressable
        onPress={() => setRecenterCount((count) => count + 1)}
        accessibilityRole="button"
        accessibilityLabel="Centrar en mi colonia"
        className="absolute right-4 top-4 h-12 w-12 items-center justify-center rounded-full bg-surface shadow-md active:bg-surface-variant dark:shadow-none"
      >
        <Icon name="center-focus-strong" className="text-primary" />
      </Pressable>
    </View>
  );
}
