import { useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useThrottledValue } from '../hooks/useTimers';
import {
  etaMinutes,
  formatAgo,
  formatEta,
  formatNextService,
  formatPassed,
} from '../services/etaFormat';
import { AppButton } from './ui/AppButton';
import { Icon } from './ui/Icon';
import { StatusBadge } from './ui/StatusBadge';

/**
 * Main sentence for the colonia: exact texts from the spec (FR-017, FR-019, FR-024, FR-025).
 * `big` is the large number of mapa.jpeg ("15 min") while the truck is coming.
 */
function coloniaMessage(eta, coloniaName) {
  switch (eta?.status) {
    case 'approaching':
      return {
        title: formatEta(eta.etaSeconds),
        lead: 'Llegará en aprox.',
        big: `${etaMinutes(eta.etaSeconds)} min`,
        caption: `para llegar a ${coloniaName}`,
      };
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

/** Green square with the truck, as in mapa.jpeg. */
function TruckBadge({ icon = 'local-shipping' }) {
  return (
    <View className="h-14 w-14 items-center justify-center rounded-2xl bg-primary-container">
      <Icon name={icon} size={32} className="text-primary" />
    </View>
  );
}

function Message({ icon, text }) {
  return (
    <View className="flex-row items-center gap-3">
      <TruckBadge icon={icon} />
      <Text className="flex-1 font-sans-bold text-body text-on-surface">{text}</Text>
    </View>
  );
}

function Tracking({ live, coloniaName, now }) {
  const [open, setOpen] = useState(false);
  const truck = live.truck ?? {};
  const eta = live.eta ?? {};
  const main = coloniaMessage(eta.colonia, coloniaName);
  const home = homeMessage(eta.home);
  const announced = useThrottledValue([main.title, home].filter(Boolean).join('. '));
  const lastSignal = truck.position?.receivedAt ? formatAgo(truck.position.receivedAt, now) : null;
  const status = truck.displayStatus ?? 'no_signal';

  return (
    <View className="gap-3">
      <Pressable
        onPress={() => setOpen((value) => !value)}
        accessibilityRole="button"
        accessibilityLabel={announced}
        accessibilityHint={open ? 'Ocultar detalles' : 'Ver detalles del camión'}
        accessibilityState={{ expanded: open }}
        accessibilityLiveRegion="polite"
        className="flex-row items-center gap-3 active:opacity-80"
      >
        <TruckBadge />
        <View className="flex-1">
          {main.big ? (
            <>
              <Text className="font-sans text-body text-on-surface">{main.lead}</Text>
              <Text className="font-sans-bold text-display text-on-surface">{main.big}</Text>
            </>
          ) : (
            <Text className="font-sans-bold text-heading text-on-surface">{main.title}</Text>
          )}
        </View>
        <Icon name={open ? 'expand-more' : 'chevron-right'} size={30} className="text-on-surface" />
      </Pressable>
      {status !== 'on_route' ? (
        <StatusBadge
          status={status}
          detail={status === 'no_signal' && lastSignal ? lastSignal : undefined}
        />
      ) : null}
      {live.etaMayBeInaccurate ? (
        <View className="flex-row items-start gap-2 rounded-control bg-warning-container p-3">
          <Icon name="warning-amber" className="text-warning" />
          <Text className="flex-1 font-sans text-body text-warning">
            El tiempo estimado puede no ser exacto: el camión no ha enviado su ubicación.
          </Text>
        </View>
      ) : null}
      {open ? (
        <View className="gap-2 border-t border-divider pt-3">
          {main.big ? (
            <Text className="font-sans text-body text-on-surface-variant">{`${main.title} ${main.caption}`}</Text>
          ) : main.caption ? (
            <Text className="font-sans text-body text-on-surface-variant">{main.caption}</Text>
          ) : null}
          {home ? <Text className="font-sans-bold text-body text-on-surface">{home}</Text> : null}
          {status === 'on_route' ? <StatusBadge status={status} /> : null}
          <Text className="font-sans text-caption text-on-surface-variant">
            {`Camión ${truck.economicNumber ?? ''}${lastSignal ? ` · última señal ${lastSignal}` : ''}`}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

/** Card over the map (mapa.jpeg): when the truck arrives at the selected colonia. */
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
        <Message icon="info-outline" text="Aún no hay un camión asignado a tu colonia" />
        <StatusBadge status="no_truck" />
      </View>
    );
  } else if (live.state === 'no_service_today') {
    content = <Message icon="event" text={formatNextService(live.next)} />;
  } else {
    content = (
      <Message icon="info-outline" text="Esta colonia todavía no tiene ruta de recolección." />
    );
  }

  // Floating card over the map; it slides in (Reanimated respects the system's reduced motion).
  return (
    <Animated.View entering={FadeInDown.duration(320)}>
      <View className="mx-3 mb-3 gap-2 rounded-card bg-surface p-4 shadow-lg shadow-black/15 dark:border dark:border-divider dark:shadow-none">
        <View className="flex-row items-center gap-1.5">
          <Icon name="place" size={18} className="text-primary" />
          <Text className="font-sans-bold text-caption text-on-surface-variant">{coloniaName}</Text>
        </View>
        {content}
      </View>
    </Animated.View>
  );
}
