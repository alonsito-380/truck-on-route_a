import {
  MdBlock,
  MdBuild,
  MdCheckCircle,
  MdLocalShipping,
  MdPauseCircle,
  MdPublic,
  MdSignalCellularConnectedNoInternet0Bar,
  MdVisibilityOff,
} from 'react-icons/md';

// Icon + text + color, never color alone (plan.md, "Estados del camión").
const STATUSES = {
  on_route: { icon: MdLocalShipping, text: 'En ruta', tone: 'primary' },
  no_signal: { icon: MdSignalCellularConnectedNoInternet0Bar, text: 'Sin señal', tone: 'warning' },
  out_of_service: { icon: MdBuild, text: 'Fuera de servicio', tone: 'neutral' },
  idle: { icon: MdLocalShipping, text: 'Detenido', tone: 'neutral' },
  no_truck: { icon: MdBlock, text: 'Sin camión asignado', tone: 'neutral' },
  active: { icon: MdCheckCircle, text: 'Activo', tone: 'primary' },
  inactive: { icon: MdPauseCircle, text: 'Inactivo', tone: 'neutral' },
  published: { icon: MdPublic, text: 'Publicada', tone: 'primary' },
  hidden: { icon: MdVisibilityOff, text: 'Oculta', tone: 'neutral' },
};

const TONES = {
  primary: 'bg-primary-container text-on-primary-container',
  warning: 'bg-warning-container text-warning',
  neutral: 'bg-surface-variant text-neutral',
};

export function Badge({ status, detail }) {
  const config = STATUSES[status] ?? STATUSES.idle;
  const IconComponent = config.icon;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-bold ${TONES[config.tone]}`}
    >
      <IconComponent aria-hidden className="size-4" />
      {detail ? `${config.text} · ${detail}` : config.text}
    </span>
  );
}
