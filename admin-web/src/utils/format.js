// Dates are shown in the panel's local time zone, in Spanish.
const dateTime = new Intl.DateTimeFormat('es-MX', { dateStyle: 'medium', timeStyle: 'short' });

export const WEEKDAYS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];

/** ISO weekday (1 = lunes … 7 = domingo) → name. */
export const weekdayName = (weekday) => WEEKDAYS[weekday - 1];

export function formatDateTime(value) {
  return value ? dateTime.format(new Date(value)) : '—';
}

/** "hace un momento", "hace 3 min", "hace 2 h" or "sin señal registrada". */
export function timeAgo(value, now = Date.now()) {
  if (!value) return 'sin señal registrada';
  const minutes = Math.floor((now - new Date(value).getTime()) / 60000);
  if (minutes < 1) return 'hace un momento';
  if (minutes < 60) return `hace ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `hace ${hours} h`;
  return `hace ${Math.floor(hours / 24)} d`;
}
