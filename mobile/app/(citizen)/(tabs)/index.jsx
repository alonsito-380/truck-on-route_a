import { useNetInfo } from '@react-native-community/netinfo';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { ColoniaSearch } from '../../../components/ColoniaSearch';
import { EtaCard } from '../../../components/EtaCard';
import { LocationPermissionNotice } from '../../../components/LocationPermissionNotice';
import { TruckMap } from '../../../components/TruckMap';
import { EmptyState } from '../../../components/ui/EmptyState';
import { Icon } from '../../../components/ui/Icon';
import { OfflineBanner } from '../../../components/ui/OfflineBanner';
import { Screen } from '../../../components/ui/Screen';
import { useColoniaLive } from '../../../hooks/useColoniaLive';
import { useCurrentColonia } from '../../../hooks/useCurrentColonia';
import { useSessionStore } from '../../../hooks/useSessionStore';
import { useNow } from '../../../hooks/useTimers';
import { getPublicConfig } from '../../../services/config';

/** Mapa (plan.md, "Pantalla Mapa"): header, search, large map and the ETA panel. */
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

  const offline = netInfo.isConnected === false;
  const firstName = user?.fullName?.split(' ')[0] ?? '';
  // Both ids must exist: undefined === undefined would read the location of a missing address.
  const homeColoniaId = address?.colonia?.id;
  const homeInColonia =
    homeColoniaId != null && homeColoniaId === colonia?.id ? address.location : null;
  const showNotice =
    !noticeClosed && (location.permission === 'undetermined' || location.permission === 'denied');

  return (
    <Screen>
      <View className="z-10 gap-3 px-5 pb-3 pt-2">
        <View className="flex-row items-center justify-between gap-3">
          <Text
            accessibilityRole="header"
            className="flex-1 font-sans-bold text-heading text-on-surface"
          >
            {`¡Hola, ${firstName}!`}
          </Text>
          {colonia ? (
            <Pressable
              onPress={location.permission === 'granted' ? location.recenterOnMe : undefined}
              accessibilityRole={location.permission === 'granted' ? 'button' : 'text'}
              accessibilityLabel={`Colonia ${colonia.name}`}
              accessibilityHint={
                location.permission === 'granted' ? 'Volver a la colonia donde estás' : undefined
              }
              className="min-h-touch max-w-[60%] flex-row items-center gap-1 rounded-full bg-primary-container px-3"
            >
              <Icon name="place" size={20} className="text-on-primary-container" />
              <Text
                numberOfLines={1}
                className="font-sans-bold text-caption text-on-primary-container"
              >
                {colonia.name}
              </Text>
            </Pressable>
          ) : null}
        </View>
        <ColoniaSearch onSelect={location.selectColonia} />
        {offline ? (
          <OfflineBanner message="Sin conexión: mostrando la última información recibida" />
        ) : null}
        {showNotice ? (
          <LocationPermissionNotice
            permission={location.permission}
            onAllow={location.requestPermission}
            onSkip={() => {
              location.declinePermission();
              setNoticeClosed(true);
            }}
          />
        ) : null}
      </View>

      {colonia ? (
        <View className="flex-1">
          <TruckMap
            live={live}
            zone={zone}
            home={homeInColonia}
            config={config.data}
            offline={offline}
          />
          <EtaCard
            live={live}
            coloniaName={colonia.name}
            isLoading={isLoading}
            error={error}
            onRetry={refetch}
            now={now}
          />
        </View>
      ) : location.needsChoice ? (
        <View className="px-5">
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
    </Screen>
  );
}
