import { DrawEditor } from './DrawEditor';

const LABELS = {
  toolbar: 'Herramientas de la zona',
  draw: 'Dibujar zona',
  drawingHint: 'Haz clic en cada esquina de la colonia y clic en el primer punto para cerrarla.',
  readyHint: 'Zona lista. Puedes editar sus vértices o dibujarla de nuevo.',
  emptyHint: 'Usa "Dibujar zona" para marcar el límite de la colonia.',
};

/**
 * Polygon of a colonia; the other colonias are shown as reference. Emits a GeoJSON Polygon.
 * Drawing by hand is the advanced option (showTools); usually the zone comes from a search.
 */
export function ZoneEditor({ value, onChange, otherZones = [], showTools, onMapClick }) {
  return (
    <DrawEditor
      kind="polygon"
      value={value}
      onChange={onChange}
      zones={otherZones}
      labels={LABELS}
      showTools={showTools}
      onMapClick={onMapClick}
    />
  );
}
