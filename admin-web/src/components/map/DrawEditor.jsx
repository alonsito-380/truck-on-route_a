import { useCallback, useEffect, useRef, useState } from 'react';
import { MdDelete, MdEdit, MdGesture } from 'react-icons/md';
import {
  TerraDraw,
  TerraDrawLineStringMode,
  TerraDrawPolygonMode,
  TerraDrawSelectMode,
} from 'terra-draw';
import { Button } from '../ui/Button';
import { MapView } from './MapView';

const token = (name) =>
  getComputedStyle(document.documentElement).getPropertyValue(`--color-${name}`).trim();

const editableFeature = {
  feature: {
    draggable: true,
    coordinates: { midpoints: true, draggable: true },
  },
};

/** Bounding box [[w, s], [e, n]] of some geometries, or null. */
function bounds(geometries) {
  const points = geometries
    .filter(Boolean)
    .flatMap((g) => (g.type === 'Polygon' ? g.coordinates.flat() : g.coordinates));
  if (points.length === 0) return null;
  const lngs = points.map((p) => p[0]);
  const lats = points.map((p) => p[1]);
  return [
    [Math.min(...lngs), Math.min(...lats)],
    [Math.max(...lngs), Math.max(...lats)],
  ];
}

/**
 * Draws one polygon or one line on the map (Google Maps or MapLibre) with terra-draw: Dibujar, Editar vértices (drag a
 * vertex or a midpoint) and Borrar, all with buttons. `value` is only read when the editor
 * mounts (give it a `key` to load another geometry); every finished change calls onChange with
 * the GeoJSON geometry, or null after Borrar.
 */
export function DrawEditor({ kind, value, onChange, zones = [], routes = [], labels }) {
  const drawRef = useRef(null);
  const featureId = useRef(null);
  const [mode, setMode] = useState('static');
  const [hasShape, setHasShape] = useState(Boolean(value));
  const initial = useRef({ value, zones, routes });
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  const onMapReady = useCallback(
    ({ createAdapter, fitBounds }) => {
      const color = token('accent');
      const drawMode =
        kind === 'polygon'
          ? new TerraDrawPolygonMode({
              styles: { fillColor: color, outlineColor: color, fillOpacity: 0.25 },
            })
          : new TerraDrawLineStringMode({ styles: { lineStringColor: color, lineStringWidth: 5 } });
      const draw = new TerraDraw({
        adapter: createAdapter(),
        modes: [drawMode, new TerraDrawSelectMode({ flags: { [kind]: editableFeature } })],
      });
      const { value: start, zones: refZones, routes: refRoutes } = initial.current;
      // Google Maps needs its overlay ready before features can be added.
      draw.on('ready', () => {
        if (!start) return;
        const id = crypto.randomUUID();
        draw.addFeatures([{ id, type: 'Feature', geometry: start, properties: { mode: kind } }]);
        featureId.current = id;
      });
      draw.start();
      const box = bounds([start, ...refZones.map((z) => z.zone), ...refRoutes.map((r) => r.path)]);
      if (box) fitBounds(box);

      draw.on('finish', (id) => {
        const feature = draw.getSnapshotFeature(id);
        if (!feature || feature.geometry.type.toLowerCase() !== kind) return;
        // Only one shape at a time: a new drawing replaces the previous one.
        if (featureId.current && featureId.current !== id) {
          draw.removeFeatures([featureId.current]);
        }
        featureId.current = id;
        setHasShape(true);
        onChangeRef.current(feature.geometry);
        if (draw.getMode() === kind) {
          draw.setMode('select');
          setMode('select');
        }
      });
      drawRef.current = draw;
    },
    [kind],
  );

  useEffect(
    () => () => {
      drawRef.current?.stop();
      drawRef.current = null;
    },
    [],
  );

  const startDrawing = () => {
    const draw = drawRef.current;
    if (!draw) return;
    if (featureId.current) {
      draw.removeFeatures([featureId.current]);
      featureId.current = null;
      setHasShape(false);
    }
    draw.setMode(kind);
    setMode(kind);
  };
  const startEditing = () => {
    const draw = drawRef.current;
    if (!draw || !featureId.current) return;
    draw.setMode('select');
    draw.selectFeature(featureId.current);
    setMode('select');
  };
  const erase = () => {
    const draw = drawRef.current;
    if (!draw) return;
    draw.clear();
    featureId.current = null;
    setHasShape(false);
    setMode('static');
    onChangeRef.current(null);
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2" role="toolbar" aria-label={labels.toolbar}>
        <Button
          variant={mode === kind ? 'primary' : 'secondary'}
          icon={MdGesture}
          onClick={startDrawing}
        >
          {labels.draw}
        </Button>
        <Button
          variant={mode === 'select' ? 'primary' : 'secondary'}
          icon={MdEdit}
          onClick={startEditing}
          disabled={!hasShape}
        >
          Editar vértices
        </Button>
        <Button variant="ghost" icon={MdDelete} onClick={erase} disabled={!hasShape}>
          Borrar
        </Button>
      </div>
      <p className="text-sm text-on-surface-variant" aria-live="polite">
        {mode === kind ? labels.drawingHint : null}
        {mode === 'select' ? 'Arrastra un vértice o un punto intermedio para ajustarlo.' : null}
        {mode === 'static' ? (hasShape ? labels.readyHint : labels.emptyHint) : null}
      </p>
      <div className="h-[460px] overflow-hidden rounded-card bg-surface">
        <MapView zones={zones} routes={routes} onMapReady={onMapReady} />
      </div>
    </div>
  );
}
