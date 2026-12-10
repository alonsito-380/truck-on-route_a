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

// Spanish connectors stay in lower case inside a name ("María de la Luz").
const CONNECTORS = new Set(['de', 'del', 'la', 'las', 'los', 'el', 'y', 'e']);

/** "SERGIO MANUEL GARCIA" → "Sergio Manuel Garcia" (only for showing; the data is not changed). */
export function properName(name) {
  if (typeof name !== 'string') return name;
  return name
    .trim()
    .replace(/\s+/g, ' ')
    .split(' ')
    .map((word, index) => {
      const lower = word.toLocaleLowerCase('es-MX');
      if (index > 0 && CONNECTORS.has(lower)) return lower;
      return lower.charAt(0).toLocaleUpperCase('es-MX') + lower.slice(1);
    })
    .join(' ');
}

/** Up to two initials of a name: "Sergio Manuel Garcia" → "SM". */
export function initials(name = '') {
  return String(name ?? '')
    .split(/\s+/)
    .filter((part) => part && !CONNECTORS.has(part.toLowerCase()))
    .slice(0, 2)
    .map((part) => part[0].toLocaleUpperCase('es-MX'))
    .join('');
}
