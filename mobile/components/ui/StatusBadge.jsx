import { Text, View } from 'react-native';
import { Icon } from './Icon';

// Icon + text + color, never color alone (plan.md, "Estados del camión").
const STATUSES = {
  on_route: { icon: 'local-shipping', text: 'En ruta', tone: 'primary' },
  no_signal: {
    icon: 'signal-cellular-connected-no-internet-0-bar',
    text: 'Sin señal',
    tone: 'warning',
  },
  out_of_service: { icon: 'build', text: 'Fuera de servicio', tone: 'neutral' },
  idle: { icon: 'local-shipping', text: 'Detenido', tone: 'neutral' },
  passed: { icon: 'check-circle', text: 'Ya pasó', tone: 'neutral' },
  no_truck: { icon: 'block', text: 'Sin camión asignado', tone: 'neutral' },
  active: { icon: 'check-circle', text: 'Activo', tone: 'primary' },
  inactive: { icon: 'pause-circle', text: 'Inactivo', tone: 'neutral' },
};

const TONES = {
  primary: { box: 'bg-primary-container', text: 'text-on-primary-container' },
  warning: { box: 'bg-warning-container', text: 'text-warning' },
  neutral: { box: 'bg-surface-variant', text: 'text-neutral' },
};

export const STATUS_TEXT = Object.fromEntries(
  Object.entries(STATUSES).map(([key, value]) => [key, value.text]),
);

/** `detail` is appended after the text, e.g. "Sin señal · hace 6 min". */
export function StatusBadge({ status, detail }) {
  const config = STATUSES[status] ?? STATUSES.idle;
  const tone = TONES[config.tone];
  const label = detail ? `${config.text} · ${detail}` : config.text;
  return (
    <View
      className={`flex-row items-center gap-2 self-start rounded-full px-3 py-1.5 ${tone.box}`}
      accessible
      accessibilityLabel={label}
    >
      <Icon name={config.icon} size={20} className={tone.text} />
      <Text className={`font-sans-bold text-caption ${tone.text}`}>{label}</Text>
    </View>
  );
}
