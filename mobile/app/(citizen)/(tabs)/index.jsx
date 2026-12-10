import { useNetInfo } from '@react-native-community/netinfo';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { ColoniaSearch } from '../../../components/ColoniaSearch';
import { EtaCard } from '../../../components/EtaCard';
import { LocationPermissionNotice } from '../../../components/LocationPermissionNotice';
import { ProfilePhoto } from '../../../components/ProfilePhoto';
import { TruckMap } from '../../../components/TruckMap';
import { EmptyState } from '../../../components/ui/EmptyState';
import { Icon } from '../../../components/ui/Icon';
import { OfflineBanner } from '../../../components/ui/OfflineBanner';
import { SafeAreaView } from '../../../components/ui/interop';
import { useColoniaLive } from '../../../hooks/useColoniaLive';
import { useCurrentColonia } from '../../../hooks/useCurrentColonia';
import { useMyLocation } from '../../../hooks/useMyLocation';
import { api } from '../../../services/api';
import { useSessionStore } from '../../../hooks/useSessionStore';
import { useNow } from '../../../hooks/useTimers';
import { getPublicConfig } from '../../../services/config';
import { properName } from '../../../services/names';

/** Round floating button over the map (mi ubicación, capas, campanita). */
function MapButton({ icon, label, hint, onPress, active = false }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityState={{ selected: active }}
      className={`h-14 w-14 items-center justify-center rounded-full shadow-md shadow-black/20 active:opacity-80 dark:border dark:border-divider dark:shadow-none ${
        active ? 'bg-primary' : 'bg-surface'
      }`}
    >
      <Icon name={icon} size={28} className={active ? 'text-on-primary' : 'text-primary'} />
    </Pressable>
  );
}

/**
 * Mapa (mapa.jpeg): the map fills the screen; the greeting with the bell and the search float
 * on top, "mi ubicación" and "capas" on the right, and the arrival time in a card at the bottom.
 * Nothing floats over the colonia's name (it used to sit under the map's controls).
 */
export default function MapScreen() {
  const user = useSessionStore((state) => state.user);
  const address = user?.address ?? null;
  const location = useCurrentColonia(address?.colonia ?? null);
  const { colonia } = location;
  const { live, zone, isLoading, error, refetch } = useColoniaLive(colonia?.id);
  const config = useQuery({ queryKey: ['config', 'public'], queryFn: getPublicConfig });
  const netInfo = useNetInfo();
  const now = useNow();
  const [noticeClosed, setNoticeClosed] = useState(false);
  const [recenter, setRecenter] = useState(0);
  const [base, setBase] = useState('streets');
  const [centerOn, setCenterOn] = useState(null);
  // A searched place that is not near any registered colonia: the card says so.
  const [placeOnly, setPlaceOnly] = useState(null);
  const placeLabel = useMyLocation((state) => state.placeLabel);

  // Any colonia or locality: the map moves there at once; then the registered colonia that
  // contains it (or is within 3 km of its center) gives the route status for the card.
  async function selectPlace(item) {
    if (item.center) setCenterOn({ ...item.center, at: Date.now() });
    if (item.coloniaId) {
      setPlaceOnly(null);
      location.selectColonia({ id: item.coloniaId, name: item.name });
      return;
    }
    const found = item.center
      ? await api
          .get(`/colonias/locate?lat=${item.center.lat}&lng=${item.center.lng}`)
          .catch(() => null)
      : null;
    if (found?.colonia) {
      setPlaceOnly(null);
      location.selectColonia({ ...found.colonia, label: item.label ?? item.name });
    } else {
      setPlaceOnly(item);
    }
  }

  const offline = netInfo.isConnected === false;
  const firstName = properName(user?.fullName?.split(' ')[0] ?? '');
  // Both ids must exist: undefined === undefined would read the location of a missing address.
  const homeColoniaId = address?.colonia?.id;
  const homeInColonia =
    homeColoniaId != null && homeColoniaId === colonia?.id ? address.location : null;
  const showNotice =
    !noticeClosed && (location.permission === 'undetermined' || location.permission === 'denied');
  const canUseSatellite = Boolean(config.data?.mapSatellite) && !offline;

  // "Mi ubicación": locate again and center the map on the blue dot; without a position
  // (no permission yet, GPS off) ask for it or fit the colonia instead.
  async function goToMyLocation() {
    const state =
      location.permission === 'granted'
        ? await location.recenterOnMe?.()
        : location.permission === 'undetermined'
          ? await location.requestPermission?.()
          : null;
    const here = state?.coords ?? location.coords;
    if (here) setCenterOn({ ...here, at: Date.now() });
    else setRecenter((count) => count + 1);
  }

  return (
    <View className="flex-1 bg-background">
      {colonia ? (
        <View className="absolute inset-0">
          <TruckMap
            live={live}
            zone={zone}
            home={homeInColonia}
            config={config.data}
            offline={offline}
            recenterRequest={recenter}
            base={canUseSatellite ? base : 'streets'}
            me={location.coords}
            centerOn={centerOn}
          />
        </View>
      ) : null}

      <SafeAreaView edges={['top']} pointerEvents="box-none" className="z-10 gap-3 px-3 pt-2">
        <View className="flex-row items-center gap-3">
          <View className="flex-1 flex-row items-center gap-3 rounded-card bg-surface/95 p-3 shadow-lg shadow-black/15 dark:border dark:border-divider dark:shadow-none">
            <ProfilePhoto user={user} size={48} />
            <View className="flex-1">
              <Text
                accessibilityRole="header"
                numberOfLines={1}
                className="font-sans-bold text-heading text-on-surface"
              >
                {`¡Hola, ${firstName}! 👋`}
              </Text>
              <Text numberOfLines={1} className="font-sans text-caption text-on-surface-variant">
                Que tengas un gran día
              </Text>
            </View>
          </View>
          <MapButton
            icon="notifications-none"
            label="Notificaciones"
            hint="Avisos de llegada del camión"
            onPress={() => router.push('/notifications')}
          />
        </View>

        <ColoniaSearch
          places
          onSelect={selectPlace}
          placeholder={placeLabel ? `📍 ${placeLabel}` : 'Buscar colonia o localidad…'}
        />

        {offline ? (
          <OfflineBanner message="Sin conexión: mostrando la última información recibida" />
        ) : null}
        {showNotice ? (
          <LocationPermissionNotice
            permission={location.permission}
            onAllow={location.requestPermission}
            onSkip={() => {
              location.declinePermission?.();
              setNoticeClosed(true);
            }}
          />
        ) : null}
      </SafeAreaView>

      {colonia ? (
        <View pointerEvents="box-none" className="absolute bottom-0 left-0 right-0 gap-3">
          <View pointerEvents="box-none" className="items-end gap-3 px-4">
            <MapButton
              icon="my-location"
              label="Mi ubicación"
              hint="Centra el mapa en tu ubicación"
              onPress={goToMyLocation}
            />
            {canUseSatellite ? (
              <MapButton
                icon="layers"
                label={base === 'satellite' ? 'Ver mapa de calles' : 'Ver vista satélite'}
                active={base === 'satellite'}
                onPress={() =>
                  setBase((value) => (value === 'satellite' ? 'streets' : 'satellite'))
                }
              />
            ) : null}
          </View>
          {placeOnly ? (
            <View className="mx-3 mb-3 gap-1 rounded-card bg-surface p-4 shadow-lg shadow-black/15 dark:border dark:border-divider dark:shadow-none">
              <Text className="font-sans-bold text-heading text-on-surface">
                {placeOnly.label ?? placeOnly.name}
              </Text>
              <Text className="font-sans text-body text-on-surface-variant">
                Esta colonia todavía no tiene ruta de recolección.
              </Text>
            </View>
          ) : (
            <EtaCard
              live={live}
              coloniaName={colonia.label ? `${colonia.label} · ${colonia.name}` : colonia.name}
              isLoading={isLoading}
              error={error}
              onRetry={refetch}
              now={now}
            />
          )}
        </View>
      ) : location.needsChoice ? (
        <View className="flex-1 justify-center px-5">
          <EmptyState
            icon="travel-explore"
            title="Elige una colonia"
            message={
              address
                ? 'Tu domicilio no está dentro de ninguna colonia registrada. Busca tu colonia arriba; podrás corregir tu dirección en Mi cuenta.'
                : 'Busca tu colonia arriba para ver el camión y su tiempo de llegada.'
            }
          />
        </View>
      ) : null}
    </View>
  );
}
