import { useNetInfo } from '@react-native-community/netinfo';
import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { MapWebView } from '../../components/MapWebView';
import { Card } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { Icon } from '../../components/ui/Icon';
import { OfflineBanner } from '../../components/ui/OfflineBanner';
import { Screen } from '../../components/ui/Screen';
import { ScreenHeader } from '../../components/ui/ScreenHeader';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useDriverLocationBackup } from '../../hooks/useDriverLocationBackup';
import { useDriverOffline } from '../../hooks/useDriverOffline';
import { useOwnTruckPosition } from '../../hooks/useOwnTruckPosition';
import { getPublicConfig } from '../../services/config';
import { formatDateTime, formatLongDate } from '../../services/etaFormat';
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

function TruckRow({ truck }) {
  if (!truck) return null;
  return (
    <View className="flex-row items-center gap-3">
      <Icon name="local-shipping" className="text-primary" />
      <Text className="font-sans-bold text-body text-on-surface">
        {`Camión ${truck.economicNumber}${truck.plates ? ` · ${truck.plates}` : ''}`}
      </Text>
    </View>
  );
}

const BACKUP_TEXT = {
  asking: { icon: 'gps-not-fixed', text: 'Pidiendo permiso de ubicación…' },
  device: { icon: 'gps-fixed', text: 'El GPS del camión está enviando la ubicación.' },
  phone: {
    icon: 'smartphone',
    text: 'El GPS del camión no responde: tu celular envía la ubicación como respaldo. Mantén esta pantalla abierta.',
  },
  denied: {
    icon: 'location-disabled',
    text: 'Sin permiso de ubicación: si falla el GPS del camión no habrá respaldo. Actívalo en Ajustes del teléfono.',
  },
  error: {
    icon: 'sync-problem',
    text: 'No se pudo enviar la ubicación de respaldo; se reintentará.',
  },
};

/** Explains what the phone backup is doing (only during an assignment). */
function LocationBackupNotice({ state }) {
  const info = BACKUP_TEXT[state];
  if (!info) return null;
  return (
    <Card className="flex-row items-center gap-3" accessibilityLiveRegion="polite">
      <Icon
        name={info.icon}
        className={state === 'phone' || state === 'denied' ? 'text-warning' : 'text-primary'}
      />
      <Text className="flex-1 font-sans text-body text-on-surface">{info.text}</Text>
    </Card>
  );
}

/** "Hoy" (FR-040/041): status, truck, today's route and colonias, from the current assignment. */
export default function DriverTodayScreen() {
  const { bundle, stale, loading, error, refresh } = useDriverOffline();
  const netInfo = useNetInfo();
  const config = useQuery({ queryKey: ['config', 'public'], queryFn: getPublicConfig });
  const offline = stale || netInfo.isConnected === false;

  const status = bundle?.status;
  const today = bundle?.today;
  const path = today?.serviceToday ? (today.route?.path ?? null) : null;
  const routeName = today?.route?.name ?? 'Tu ruta';
  const routeColonias = today?.route?.colonias ?? [];
  const bounds = useMemo(() => (path?.coordinates?.length ? boundsOf(path) : null), [path]);
  const onAssignment = status?.status === 'active';
  const backup = useDriverLocationBackup(onAssignment && !offline);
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
        <ScreenHeader title="Hoy" />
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
      <ScreenHeader title="Hoy" />
      {offline ? <OfflineBanner message="Sin conexión: mostrando datos guardados" /> : null}
      <StatusBadge status={active ? 'active' : 'inactive'} />
      {active ? <LocationBackupNotice state={backup} /> : null}

      {!active || !today ? (
        <EmptyState
          icon="route"
          title="No tienes ruta asignada"
          message="Cuando el administrador te asigne una ruta, aparecerá aquí."
        />
      ) : !today.serviceToday ? (
        <Card className="gap-3">
          <Text className="font-sans-bold text-heading text-on-surface">
            Hoy no hay recolección en tu ruta
          </Text>
          <Text className="font-sans text-body text-on-surface-variant">{routeName}</Text>
          <TruckRow truck={today.truck} />
          <Text className="font-sans text-body text-on-surface">
            {today.next?.date
              ? `Tu próximo turno es el ${formatLongDate(today.next.date)} a las ${shortTime(today.next.startTime)}.`
              : 'Tu ruta no tiene días programados.'}
          </Text>
        </Card>
      ) : (
        <>
          <Card className="gap-3">
            <Text className="font-sans-bold text-heading text-on-surface">{routeName}</Text>
            <TruckRow truck={today.truck} />
            {today.shift ? (
              <View className="flex-row items-center gap-3">
                <Icon name="schedule" className="text-primary" />
                <Text className="font-sans text-body text-on-surface">
                  {`Horario: ${shortTime(today.shift.startTime)} a ${shortTime(today.shift.endTime)}`}
                </Text>
              </View>
            ) : null}
            {status.assignment?.assignedAt ? (
              <Text className="font-sans text-caption text-on-surface-variant">
                {`Asignada el ${formatDateTime(status.assignment.assignedAt)}`}
              </Text>
            ) : null}
          </Card>

          <View className="h-72 overflow-hidden rounded-card">
            <MapWebView
              config={config.data}
              offline={offline}
              route={path}
              truck={liveTruck}
              bounds={bounds}
              accessibilityLabel={`Mapa del recorrido de la ${routeName}`}
            />
          </View>

          <Card className="gap-1">
            <Text
              accessibilityRole="header"
              className="pb-2 font-sans-bold text-heading text-on-surface"
            >
              Colonias en orden
            </Text>
            {routeColonias.length === 0 ? (
              <Text className="font-sans text-body text-on-surface-variant">
                Tu ruta todavía no tiene colonias.
              </Text>
            ) : null}
            {routeColonias.map((colonia) => (
              <View
                key={colonia.id}
                className="min-h-touch flex-row items-center gap-3 border-b border-outline py-2"
              >
                <View className="min-h-9 min-w-9 items-center justify-center rounded-full bg-primary-container px-1">
                  <Text className="font-sans-bold text-caption text-on-primary-container">
                    {colonia.position}
                  </Text>
                </View>
                <Text className="flex-1 font-sans text-body text-on-surface">{colonia.name}</Text>
                <Text className="font-sans-bold text-body text-on-surface-variant">
                  {`≈ ${shortTime(colonia.approxTime)}`}
                </Text>
              </View>
            ))}
          </Card>
        </>
      )}
    </Screen>
  );
}
