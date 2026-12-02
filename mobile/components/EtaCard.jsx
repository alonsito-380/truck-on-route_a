import { ActivityIndicator, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useThrottledValue } from '../hooks/useTimers';
import { formatAgo, formatEta, formatNextService, formatPassed } from '../services/etaFormat';
import { AppButton } from './ui/AppButton';
import { Icon } from './ui/Icon';
import { StatusBadge } from './ui/StatusBadge';

/** Main sentence for the colonia: exact texts from the spec (FR-017, FR-019, FR-024, FR-025). */
function coloniaMessage(eta, coloniaName) {
  switch (eta?.status) {
    case 'approaching':
      return { title: formatEta(eta.etaSeconds), caption: `para llegar a ${coloniaName}` };
    case 'inside':
      return { title: 'El camión está en tu colonia', caption: coloniaName };
    case 'passed':
      return { title: formatPassed(eta.passedAt), caption: null };
    case 'scheduled':
      return {
        title: eta.approxTime
          ? `Hoy pasa aproximadamente a las ${eta.approxTime}`
          : 'Hoy pasa el camión',
        caption: 'El camión todavía no sale',
      };
    default:
      return { title: '', caption: null };
  }
}

function homeMessage(home) {
  if (!home) return null;
  return home.status === 'passed'
    ? 'A tu domicilio: el camión ya pasó'
    : `A tu domicilio: ${formatEta(home.etaSeconds)}`;
}

function Message({ icon, text }) {
  return (
    <View className="flex-row items-start gap-3">
      <Icon name={icon} className="text-neutral" />
      <Text className="flex-1 font-sans-bold text-heading text-on-surface">{text}</Text>
    </View>
  );
}

function Tracking({ live, coloniaName, now }) {
  const truck = live.truck ?? {};
  const eta = live.eta ?? {};
  const main = coloniaMessage(eta.colonia, coloniaName);
  const home = homeMessage(eta.home);
  const announced = useThrottledValue([main.title, home].filter(Boolean).join('. '));
  const lastSignal = truck.position?.receivedAt ? formatAgo(truck.position.receivedAt, now) : null;

  return (
    <View className="gap-3">
      <StatusBadge
        status={truck.displayStatus ?? 'no_signal'}
        detail={truck.displayStatus === 'no_signal' && lastSignal ? lastSignal : undefined}
      />
      <View accessible accessibilityLabel={announced} accessibilityLiveRegion="polite">
        <Text className="font-sans-bold text-display text-on-surface">{main.title}</Text>
        {main.caption ? (
          <Text className="font-sans text-body text-on-surface-variant">{main.caption}</Text>
        ) : null}
      </View>
      {home ? <Text className="font-sans-bold text-body text-on-surface">{home}</Text> : null}
      {live.etaMayBeInaccurate ? (
        <View className="flex-row items-start gap-2 rounded-control bg-warning-container p-3">
          <Icon name="warning-amber" className="text-warning" />
          <Text className="flex-1 font-sans text-body text-warning">
            El tiempo estimado puede no ser exacto: el camión no ha enviado su ubicación.
          </Text>
        </View>
      ) : null}
      <Text className="font-sans text-caption text-on-surface-variant">
        {`Camión ${truck.economicNumber ?? ''}${lastSignal ? ` · última señal ${lastSignal}` : ''}`}
      </Text>
    </View>
  );
}

/** Fixed bottom panel of the Mapa screen: status and ETA of the selected colonia. */
export function EtaCard({ live, coloniaName, isLoading, error, onRetry, now = new Date() }) {
  let content;
  if (isLoading) {
    content = <ActivityIndicator accessibilityLabel="Cargando" className="py-4 text-primary" />;
  } else if (error) {
    content = (
      <View className="gap-3">
        <Message icon="cloud-off" text={error.message} />
        <AppButton label="Intentar de nuevo" variant="secondary" onPress={onRetry} />
      </View>
    );
  } else if (!live) {
    content = null;
  } else if (live.state === 'tracking') {
    content = <Tracking live={live} coloniaName={coloniaName} now={now} />;
  } else if (live.state === 'no_truck') {
    content = (
      <View className="gap-3">
        <StatusBadge status="no_truck" />
        <Message icon="info-outline" text="Aún no hay un camión asignado a tu colonia" />
      </View>
    );
  } else if (live.state === 'no_service_today') {
    content = <Message icon="event" text={formatNextService(live.next)} />;
  } else {
    content = (
      <Message icon="info-outline" text="Esta colonia todavía no tiene ruta de recolección." />
    );
  }

  // Bottom sheet over the map; it slides in (Reanimated respects the system's reduced motion).
  return (
    <Animated.View entering={FadeInDown.duration(320)}>
      <View className="gap-2 rounded-t-[28px] bg-surface px-5 pb-5 pt-3 shadow-2xl dark:shadow-none">
        <View className="h-1.5 w-12 self-center rounded-full bg-divider" />
        <View className="flex-row items-center gap-1.5">
          <Icon name="place" size={18} className="text-primary" />
          <Text className="font-sans-bold text-caption text-on-surface-variant">{coloniaName}</Text>
        </View>
        {content}
      </View>
    </Animated.View>
  );
}
