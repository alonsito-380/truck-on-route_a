import { MdRefresh, MdWarningAmber } from 'react-icons/md';
import { formatDistance } from './routePath';
import { FormError } from '../FormField';
import { RouteEditor } from '../map/RouteEditor';
import { Button } from '../ui/Button';

/** Text for the warnings of POST /admin/routes/generatePath. */
function warningText(warning, byId) {
  if (warning.code === 'ROUTER_UNAVAILABLE') {
    return 'El servicio de calles (OSRM) no respondió: unimos los centros de las colonias en línea recta. Pulsa “Volver a generar” en un momento o dibuja el recorrido a mano.';
  }
  const name = byId.get(warning.coloniaId)?.name ?? 'una colonia';
  return `El recorrido por las calles no entra a ${name}. Revisa su zona o dibuja ese tramo a mano.`;
}

/**
 * Preview of the route path on the map with "Volver a generar". The path is generated along
 * the streets through the colonias; "Avanzado: dibujar recorrido" lets the admin draw it.
 */
export function RoutePathPreview({
  path,
  onChange,
  zones,
  byId,
  generation,
  onRegenerate,
  canGenerate,
  advanced,
  onToggleAdvanced,
  error,
}) {
  const warnings = generation.data?.warnings ?? [];
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-bold">
          Recorrido
          {path ? (
            <span className="ml-2 font-normal text-on-surface-variant">{formatDistance(path)}</span>
          ) : null}
        </span>
        <div className="flex gap-2">
          <Button
            variant="secondary"
            icon={MdRefresh}
            onClick={onRegenerate}
            loading={generation.isPending}
            disabled={!canGenerate}
          >
            {path ? 'Volver a generar' : 'Generar recorrido'}
          </Button>
          <Button variant="ghost" onClick={onToggleAdvanced}>
            {advanced ? 'Ocultar dibujo a mano' : 'Avanzado: dibujar recorrido'}
          </Button>
        </div>
      </div>
      {generation.isPending ? (
        <p role="status" className="text-sm text-on-surface-variant">
          Trazando el recorrido por las calles…
        </p>
      ) : null}
      {generation.error ? <FormError error={generation.error} /> : null}
      {warnings.length > 0 ? (
        <div
          role="status"
          className="flex flex-col gap-1 rounded-control bg-warning-container p-3 text-warning"
        >
          {warnings.map((warning) => (
            <p key={`${warning.code}-${warning.coloniaId ?? ''}`} className="flex gap-2">
              <MdWarningAmber aria-hidden className="mt-0.5 size-5 shrink-0" />
              {warningText(warning, byId)}
            </p>
          ))}
        </div>
      ) : null}
      <RouteEditor value={path} onChange={onChange} zones={zones} showTools={advanced} />
      {error ? <p className="text-sm text-danger">{error}</p> : null}
    </div>
  );
}
