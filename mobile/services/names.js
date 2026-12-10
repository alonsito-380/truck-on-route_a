// Spanish connectors stay in lower case inside a name ("María de la Luz").
const CONNECTORS = new Set(['de', 'del', 'la', 'las', 'los', 'el', 'y', 'e']);

/** "SERGIO MANUEL GARCIA" → "Sergio Manuel Garcia" (only for showing). */
export function properName(name) {
  if (typeof name !== 'string') return name ?? '';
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
