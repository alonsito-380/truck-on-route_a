import { useNetInfo } from '@react-native-community/netinfo';
import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { RouteRunCard } from '../../components/driver/RouteRunCard';
import { MapWebView } from '../../components/MapWebView';
import { Card } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { Icon } from '../../components/ui/Icon';
import { OfflineBanner } from '../../components/ui/OfflineBanner';
import { Screen } from '../../components/ui/Screen';
import { ScreenHeader } from '../../components/ui/ScreenHeader';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useDriverOffline } from '../../hooks/useDriverOffline';
import { useOwnTruckPosition } from '../../hooks/useOwnTruckPosition';
import { useSessionStore } from '../../hooks/useSessionStore';
import { getPublicConfig } from '../../services/config';
import { properName } from '../../services/names';
import { formatLongDate } from '../../services/etaFormat';
import { shortTime } from '../../services/reminders';

function boundsOf(path) {
  if (!path?.coordinates?.length) return null;
  const lngs = path.coordinates.map(([lng]) => lng);
  const lats = path.coordinates.map(([, lat]) => lat);
  return [
    [Math.min(...lngs), Math.min(...lats)],
    [Math.max(...lngs), Math.max(...lats)],
  ];
}

/** Assigned truck and its status: from the truck's GPS only (never the driver's phone). */
function TruckCard({ truck, liveStatus, shift }) {
  if (!truck) return null;
  return (
    <Card className="gap-3">
      <View className="flex-row items-center gap-3">
        <View className="h-14 w-14 items-center justify-center rounded-2xl bg-primary-container">
          <Icon name="local-shipping" size={32} className="text-primary" />
        </View>
        <View className="flex-1">
          <Text className="font-sans text-caption text-on-surface-variant">Tu camión</Text>
          <Text className="font-sans-bold text-heading text-on-surface">
            {`Camión ${truck.economicNumber}`}
          </Text>
          {truck.plates ? (
            <Text className="font-sans text-caption text-on-surface-variant">
              {`Placas ${truck.plates}`}
            </Text>
          ) : null}
        </View>
      </View>
      <StatusBadge status={liveStatus ?? truck.displayStatus ?? 'no_signal'} />
      {shift ? (
        <View className="flex-row items-center gap-2">
          <Icon name="schedule" className="text-primary" />
          <Text className="font-sans text-body text-on-surface">
            {`Horario: ${shortTime(shift.startTime)} a ${shortTime(shift.endTime)}`}
          </Text>
        </View>
      ) : null}
    </Card>
  );
}

function ColoniasCard({ colonias }) {
  return (
    <Card className="gap-1">
      <Text accessibilityRole="header" className="pb-2 font-sans-bold text-heading text-on-surface">
        Colonias en orden
      </Text>
      {colonias.length === 0 ? (
        <Text className="font-sans text-body text-on-surface-variant">
          Tu ruta todavía no tiene colonias.
        </Text>
      ) : null}
      {colonias.map((colonia) => (
        <View
          key={colonia.id}
          className="min-h-touch flex-row items-center gap-3 border-b border-divider py-2"
        >
          <View className="h-9 min-w-9 items-center justify-center rounded-full bg-primary px-1">
            <Text className="font-sans-bold text-caption text-on-primary">{colonia.position}</Text>
          </View>
          <Text className="flex-1 font-sans text-body text-on-surface">{colonia.name}</Text>
          <Text className="font-sans-bold text-body text-on-surface-variant">
            {`≈ ${shortTime(colonia.approxTime)}`}
          </Text>
        </View>
      ))}
    </Card>
  );
}

/**
 * "Hoy" del chofer (FR-040/041): route of the day on the map, colonias in order, the assigned
 * truck and its status, "Iniciar/Terminar ruta" and "Reportar un problema". The location only
 * comes from the truck's GPS: this screen asks for no location permission.
 */
export default function DriverTodayScreen() {
  const { bundle, stale, loading, error, refresh } = useDriverOffline();
  const firstName = properName(
    useSessionStore((state) => state.user?.fullName?.split(' ')[0] ?? ''),
  );
  const netInfo = useNetInfo();
  const config = useQuery({ queryKey: ['config', 'public'], queryFn: getPublicConfig });
  const offline = stale || netInfo.isConnected === false;

  const status = bundle?.status;
  const today = bundle?.today;
  const path = today?.serviceToday ? (today.route?.path ?? null) : null;
  const routeName = today?.route?.name ?? 'Tu ruta';
  const bounds = useMemo(() => boundsOf(path), [path]);
  const liveTruck = useOwnTruckPosition(today?.truck?.id);

  if (loading && !bundle) {
    return (
      <Screen className="items-center justify-center">
        <ActivityIndicator size="large" accessibilityLabel="Cargando tu ruta" />
      </Screen>
    );
  }

  if (!bundle) {
    return (
      <Screen scroll>
        <ScreenHeader icon="today" title="Hoy" subtitle="Tu ruta del día" />
        <EmptyState
          icon="cloud-off"
          title="No pudimos cargar tu ruta"
          message={error?.message ?? 'Revisa tu conexión e intenta de nuevo.'}
          actionLabel="Reintentar"
          onAction={refresh}
        />
      </Screen>
    );
  }

  const active = status?.status === 'active';
  return (
    <Screen scroll>
      <ScreenHeader
        icon="today"
        title={`¡Hola, ${firstName}! 👋`}
        subtitle={active ? `Hoy: ${routeName}` : 'Sin ruta asignada'}
      />
      {offline ? <OfflineBanner message="Sin conexión: mostrando datos guardados" /> : null}

      {!active || !today ? (
        <EmptyState
          icon="route"
          title="No tienes ruta asignada"
          message="Cuando el administrador te asigne una ruta, aparecerá aquí."
        />
      ) : (
        <>
          {path ? (
            <View className="h-72 overflow-hidden rounded-card shadow-md shadow-black/10">
              <MapWebView
                config={config.data}
                offline={offline}
                route={path}
                truck={liveTruck}
                bounds={bounds}
                accessibilityLabel={`Mapa del recorrido de la ${routeName}`}
              />
            </View>
          ) : (
            <Card className="gap-1">
              <Text className="font-sans-bold text-heading text-on-surface">
                Hoy no hay recolección en tu ruta
              </Text>
              <Text className="font-sans text-body text-on-surface-variant">
                {today.next?.date
                  ? `Tu próximo turno es el ${formatLongDate(today.next.date)} a las ${shortTime(today.next.startTime)}.`
                  : 'Tu ruta no tiene días programados.'}
              </Text>
            </Card>
          )}
          <RouteRunCard
            run={today.run ?? null}
            serviceToday={Boolean(today.serviceToday)}
            offline={offline}
            onChanged={refresh}
          />
          <TruckCard truck={today.truck} liveStatus={liveTruck?.status} shift={today.shift} />
          {today.serviceToday ? <ColoniasCard colonias={today.route?.colonias ?? []} /> : null}
        </>
      )}
    </Screen>
  );
}
