import { DrawEditor } from './DrawEditor';

const LABELS = {
  toolbar: 'Herramientas del recorrido',
  draw: 'Dibujar recorrido',
  drawingHint:
    'Haz clic a lo largo de las calles en el orden en que pasa el camión; doble clic para terminar.',
  readyHint: 'Recorrido listo. Puedes editar sus vértices o dibujarlo de nuevo.',
  emptyHint: 'Usa "Dibujar recorrido" para trazar el camino del camión.',
};

/** Path of a route over the zones of its colonias. Emits a GeoJSON LineString. */
export function RouteEditor({ value, onChange, zones = [] }) {
  return (
    <DrawEditor kind="linestring" value={value} onChange={onChange} zones={zones} labels={LABELS} />
  );
}
