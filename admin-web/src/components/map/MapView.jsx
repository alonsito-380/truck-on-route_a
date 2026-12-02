import { useEffect, useState } from 'react';
import { useColorScheme } from '../../hooks/useColorScheme';
import { usePublicConfig } from '../../hooks/usePublicConfig';
import { GoogleMapView } from './GoogleMapView';
import { MapLibreMapView } from './MapLibreMapView';
import { onGoogleMapsFailure } from './googleMaps';

/**
 * The panel map. Uses Google Maps when /config/public says so (MAP_PROVIDER=google with a key)
 * and falls back to MapLibre/OpenFreeMap if there is no key or Google rejects it, so the panel
 * never runs without a map. Editors receive { provider, createAdapter, fitBounds } through
 * onMapReady, whatever the provider.
 */
export function MapView(props) {
  const { data: config, isError } = usePublicConfig();
  const scheme = useColorScheme();
  const [googleFailed, setGoogleFailed] = useState(false);
  const wantsGoogle = config?.mapProvider === 'google' && Boolean(config.googleMapsApiKey);

  useEffect(() => {
    if (!wantsGoogle) return undefined;
    return onGoogleMapsFailure(() => setGoogleFailed(true));
  }, [wantsGoogle]);

  // Without /config/public (API down) MapLibre still draws with its fallback style and view.
  if (!config && !isError) {
    return (
      <div
        className={`animate-pulse bg-surface-variant min-h-[320px] ${props.className ?? 'h-full w-full'}`}
        role="status"
        aria-label="Cargando mapa"
      />
    );
  }
  if (wantsGoogle && !googleFailed) {
    return <GoogleMapView key={scheme} config={config} scheme={scheme} {...props} />;
  }
  return <MapLibreMapView {...props} />;
}
