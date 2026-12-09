// Spanish texts for times and ETAs, always in the municipality's time zone.
export const APP_TIME_ZONE = 'America/Mexico_City';

const WEEKDAYS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MONTHS = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

const timeFormatter = new Intl.DateTimeFormat('es-MX', {
  timeZone: APP_TIME_ZONE,
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

/** 'HH:MM' of an instant in the municipality's time zone. */
export function formatTime(date) {
  const value = new Date(date ?? NaN);
  // Intl throws a RangeError on an invalid date; show nothing instead.
  return Number.isNaN(value.getTime()) ? '' : timeFormatter.format(value);
}

/** FR-024: "Aproximadamente X minutos" (rounded up, at least 1 minute). */
export function formatEta(seconds) {
  const minutes = Number.isFinite(seconds) ? Math.max(1, Math.ceil(seconds / 60)) : 1;
  return minutes === 1 ? 'Aproximadamente 1 minuto' : `Aproximadamente ${minutes} minutos`;
}

/** Whole minutes for the big number of the map card ("15 min"), at least 1. */
export function etaMinutes(seconds) {
  return Number.isFinite(seconds) ? Math.max(1, Math.ceil(seconds / 60)) : 1;
}

/** FR-025: "El camión ya pasó por tu colonia hoy a las HH:MM". */
export function formatPassed(passedAt) {
  const base = 'El camión ya pasó por tu colonia hoy';
  const time = passedAt ? formatTime(passedAt) : '';
  return time ? `${base} a las ${time}` : base;
}

/** "hace X min" for the last signal of a truck. */
export function formatAgo(date, now = new Date()) {
  const minutes = Math.floor((now.getTime() - new Date(date ?? NaN).getTime()) / 60000);
  if (Number.isNaN(minutes)) return '';
  if (minutes < 1) return 'hace menos de 1 min';
  if (minutes < 60) return `hace ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  return hours === 1 ? 'hace 1 hora' : `hace ${hours} horas`;
}

/** "jueves 23 de octubre" from a local date 'YYYY-MM-DD'. */
export function formatLongDate(dateString) {
  const [year, month, day] = String(dateString ?? '')
    .split('-')
    .map(Number);
  if (!year || !month || !day) return '';
  const date = new Date(year, month - 1, day);
  return `${WEEKDAYS[date.getDay()]} ${day} de ${MONTHS[month - 1]}`;
}

/** FR-019: next collection day and approximate time. */
export function formatNextService(next) {
  if (!next?.date) return 'Por ahora no hay recolección programada para esta colonia.';
  return `Hoy no pasa el camión. El próximo paso es el ${formatLongDate(next.date)}, aproximadamente a las ${next.approxTime}.`;
}

/** ISO weekday (1 = Monday … 7 = Sunday) → "Lunes" … "Domingo". */
export function weekdayName(isoWeekday) {
  const name = WEEKDAYS[Number(isoWeekday) % 7];
  if (!name) return '';
  return name.charAt(0).toUpperCase() + name.slice(1);
}

const dateKeyFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: APP_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** "lunes 20 de octubre a las 06:00" for an instant, in the municipality's time zone. */
export function formatDateTime(date) {
  const value = new Date(date ?? NaN);
  if (Number.isNaN(value.getTime())) return 'fecha desconocida';
  return `${formatLongDate(dateKeyFormatter.format(new Date(date)))} a las ${formatTime(date)}`;
}
