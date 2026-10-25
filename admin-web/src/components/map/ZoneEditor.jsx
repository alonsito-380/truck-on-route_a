import { DrawEditor } from './DrawEditor';

const LABELS = {
  toolbar: 'Herramientas de la zona',
  draw: 'Dibujar zona',
  drawingHint: 'Haz clic en cada esquina de la colonia y clic en el primer punto para cerrarla.',
  readyHint: 'Zona lista. Puedes editar sus vértices o dibujarla de nuevo.',
  emptyHint: 'Usa "Dibujar zona" para marcar el límite de la colonia.',
};

/** Polygon of a colonia; the other colonias are shown as reference. Emits a GeoJSON Polygon. */
export function ZoneEditor({ value, onChange, otherZones = [] }) {
  return (
    <DrawEditor
      kind="polygon"
      value={value}
      onChange={onChange}
      zones={otherZones}
      labels={LABELS}
    />
  );
}
