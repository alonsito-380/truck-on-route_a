import { MAX_RADIUS_M, MIN_RADIUS_M } from '../../utils/geo';

/** "Contorno", "Punto: círculo", or a warning that the result is only a street. */
function kindLabel(result) {
  if (result.type === 'street') return 'Es una calle: círculo en ese punto';
  return result.kind === 'polygon' ? 'Contorno' : 'Punto: círculo';
}

/**
 * What OpenStreetMap found for the name: one choice per result ("Contorno" when it has an
 * outline, "Punto" when only its center is known; a street that shares the name is marked as
 * such). Nothing found asks for a click on the map.
 */
export function LookupResults({ results, chosenId, onChoose }) {
  if (!results) return null;
  if (results.length === 0) {
    return (
      <p role="status" className="rounded-control bg-warning-container p-3 text-warning">
        No encontramos esa colonia en OpenStreetMap. Da clic en el mapa en su centro y ajusta el
        radio, o usa “Avanzado: dibujar zona”.
      </p>
    );
  }
  return (
    <fieldset className="flex flex-col gap-1">
      <legend className="mb-1.5 font-bold">
        {results.length === 1
          ? 'Encontramos esta zona'
          : `Encontramos ${results.length} lugares: elige el correcto`}
      </legend>
      {results.map((result) => (
        <label
          key={result.id}
          className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-control px-3 py-2 ${
            result.id === chosenId ? 'bg-primary-container' : 'bg-surface-variant'
          }`}
        >
          <input
            type="radio"
            name="colonia-result"
            className="size-5"
            checked={result.id === chosenId}
            onChange={() => onChoose(result)}
          />
          <span className="flex-1">{result.label}</span>
          <span className="text-sm text-on-surface-variant">{kindLabel(result)}</span>
        </label>
      ))}
    </fieldset>
  );
}

/** Radius of the circle around a point, 100 to 1000 m. */
export function RadiusField({ value, onChange }) {
  return (
    <label className="flex flex-wrap items-center gap-3">
      <span className="font-bold">Radio de la zona</span>
      <input
        type="range"
        min={MIN_RADIUS_M}
        max={MAX_RADIUS_M}
        step={50}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="w-64"
        aria-valuetext={`${value} metros`}
      />
      <span className="w-20 tabular-nums">{value} m</span>
    </label>
  );
}
