// Spanish connectors stay in lower case inside a name ("Valle de Bravo", "Barrio de la Cruz");
// roman numerals stay in upper case ("Ampliación II").
const CONNECTORS = new Set(['de', 'del', 'la', 'las', 'los', 'el', 'y', 'e']);
const ROMAN = /^(i|ii|iii|iv|v|vi|vii|viii|ix|x|xi|xii)$/i;

/**
 * "santa catarina" → "Santa Catarina": capital letter at the start of each word, the rest in
 * lower case. Spaces are tidied; hyphens and dots keep their place ("San José-Las Flores").
 */
export function titleCaseName(name) {
  if (typeof name !== 'string') return name;
  const words = name.trim().replace(/\s+/g, ' ').split(' ');
  return words
    .map((word, index) =>
      word
        .split('-')
        .map((part, partIndex) => {
          const lower = part.toLocaleLowerCase('es-MX');
          if (ROMAN.test(lower)) return lower.toLocaleUpperCase('es-MX');
          // After a hyphen a new name starts ("San José-Las Flores").
          if (index > 0 && partIndex === 0 && CONNECTORS.has(lower)) return lower;
          return lower.charAt(0).toLocaleUpperCase('es-MX') + lower.slice(1);
        })
        .join('-'),
    )
    .join(' ');
}
