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
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SafeAreaView } from '../../../components/ui/interop';
import { useColoniaLive } from '../../../hooks/useColoniaLive';
import { useCurrentColonia } from '../../../hooks/useCurrentColonia';
import { useSessionStore } from '../../../hooks/useSessionStore';
import { useNow } from '../../../hooks/useTimers';
import { getPublicConfig } from '../../../services/config';

/**
 * Mapa (plan.md, "Pantalla Mapa"): the map fills the screen; the greeting, colonia and search
 * float on top in a card, and the arrival time sits in a bottom sheet.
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
  const [headerHeight, setHeaderHeight] = useState(0);
  const insets = useSafeAreaInsets();

  const offline = netInfo.isConnected === false;
  const firstName = user?.fullName?.split(' ')[0] ?? '';
  // Both ids must exist: undefined === undefined would read the location of a missing address.
  const homeColoniaId = address?.colonia?.id;
  const homeInColonia =
    homeColoniaId != null && homeColoniaId === colonia?.id ? address.location : null;
  const showNotice =
    !noticeClosed && (location.permission === 'undetermined' || location.permission === 'denied');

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
            controlsTop={insets.top + 8 + headerHeight + 12}
          />
        </View>
      ) : null}

      <SafeAreaView edges={['top']} pointerEvents="box-none" className="z-10">
        <View
          onLayout={(event) => setHeaderHeight(event.nativeEvent.layout.height)}
          className="mx-3 mt-2 gap-3 rounded-card bg-surface p-4 shadow-lg dark:shadow-none"
        >
          <View className="flex-row items-center justify-between gap-3">
            <View className="flex-1">
              <Text className="font-sans text-caption text-on-surface-variant">Truck On Route</Text>
              <Text
                accessibilityRole="header"
                className="font-sans-bold text-heading text-on-surface"
              >
                {`¡Hola, ${firstName}!`}
              </Text>
            </View>
            {colonia ? (
              <Pressable
                onPress={location.permission === 'granted' ? location.recenterOnMe : undefined}
                accessibilityRole={location.permission === 'granted' ? 'button' : 'text'}
                accessibilityLabel={`Colonia ${colonia.name}`}
                accessibilityHint={
                  location.permission === 'granted' ? 'Volver a la colonia donde estás' : undefined
                }
                className="min-h-touch max-w-[55%] flex-row items-center gap-1 rounded-full bg-primary-container px-3"
              >
                <Icon name="place" size={20} className="text-on-primary-container" />
                <Text
                  numberOfLines={1}
                  className="shrink font-sans-bold text-caption text-on-primary-container"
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
      </SafeAreaView>

      {colonia ? (
        <View pointerEvents="box-none" className="absolute bottom-0 left-0 right-0">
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
