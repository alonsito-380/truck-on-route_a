import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
 * Shows one polygon or one line on the map (Google Maps or MapLibre) with terra-draw. `value`
 * may change from outside (a search result, a generated route): the shape on the map follows
 * it and the map zooms to it. With `showTools` the admin can also draw by hand (Dibujar,
 * Editar vértices, Borrar); every finished drawing calls onChange with the GeoJSON geometry, or
 * null after Borrar. `onMapClick` receives clicks on the map as [lng, lat].
 */
export function DrawEditor({
  kind,
  value,
  onChange,
  zones = [],
  routes = [],
  labels,
  showTools = true,
  onMapClick,
}) {
  const drawRef = useRef(null);
  const fitRef = useRef(null);
  const featureId = useRef(null);
  const shown = useRef(undefined); // geometry currently on the map
  const [mode, setMode] = useState('static');
  const [hasShape, setHasShape] = useState(Boolean(value));
  // A geometry terra-draw refuses (rare outlines from OpenStreetMap) is still shown as a layer.
  const [fallback, setFallback] = useState(null);
  const valueRef = useRef(value);
  const initial = useRef({ zones, routes });
  const onChangeRef = useRef(onChange);
  const onMapClickRef = useRef(onMapClick);
  useEffect(() => {
    onChangeRef.current = onChange;
    onMapClickRef.current = onMapClick;
    valueRef.current = value;
  });

  /** Replaces the shape on the map with `geometry` (or removes it) and zooms to it. */
  const show = useCallback(
    (geometry, { fit = true } = {}) => {
      const draw = drawRef.current;
      if (!draw) return;
      shown.current = geometry;
      if (featureId.current) {
        draw.removeFeatures([featureId.current]);
        featureId.current = null;
      }
      let rejected = null;
      if (geometry) {
        const id = crypto.randomUUID();
        const [result] = draw.addFeatures([
          { id, type: 'Feature', geometry, properties: { mode: kind } },
        ]) ?? [{ valid: true }];
        if (result?.valid === false) rejected = geometry;
        else featureId.current = id;
        const box = bounds([geometry]);
        if (fit && box) fitRef.current?.(box);
      }
      setFallback(rejected);
      setHasShape(Boolean(geometry));
    },
    [kind],
  );

  const onMapReady = useCallback(
    ({ createAdapter, fitBounds, onClick }) => {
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
      fitRef.current = fitBounds;
      drawRef.current = draw;
      const { zones: refZones, routes: refRoutes } = initial.current;
      // Google Maps needs its overlay ready before features can be added.
      draw.on('ready', () => {
        if (valueRef.current) show(valueRef.current, { fit: false });
      });
      draw.start();
      const box = bounds([
        valueRef.current,
        ...refZones.map((z) => z.zone),
        ...refRoutes.map((r) => r.path),
      ]);
      if (box) fitBounds(box);
      onClick?.((position) => {
        if (draw.getMode() === 'static') onMapClickRef.current?.(position);
      });

      draw.on('finish', (id) => {
        const feature = draw.getSnapshotFeature(id);
        if (!feature || feature.geometry.type.toLowerCase() !== kind) return;
        // Only one shape at a time: a new drawing replaces the previous one.
        if (featureId.current && featureId.current !== id) {
          draw.removeFeatures([featureId.current]);
        }
        featureId.current = id;
        shown.current = feature.geometry;
        setHasShape(true);
        setFallback(null);
        onChangeRef.current(feature.geometry);
        if (draw.getMode() === kind) {
          draw.setMode('select');
          setMode('select');
        }
      });
    },
    [kind, show],
  );

  // A new value from outside (search, radius, generated route) replaces the shape.
  useEffect(() => {
    if (!drawRef.current || value === shown.current) return;
    show(value);
  }, [value, show]);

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
    show(null, { fit: false });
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
    shown.current = null;
    setHasShape(false);
    setFallback(null);
    draw.setMode('static');
    setMode('static');
    onChangeRef.current(null);
  };

  const isPolygon = kind === 'polygon';
  const mapZones = useMemo(
    () => (isPolygon && fallback ? [...zones, { id: 'preview', name: '', zone: fallback }] : zones),
    [isPolygon, fallback, zones],
  );
  const mapRoutes = useMemo(
    () => (!isPolygon && fallback ? [...routes, { id: 'preview', path: fallback }] : routes),
    [isPolygon, fallback, routes],
  );

  return (
    <div className="flex flex-col gap-2">
      {showTools ? (
        <>
          <div
            className="flex flex-wrap items-center gap-2"
            role="toolbar"
            aria-label={labels.toolbar}
          >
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
              disabled={!hasShape || Boolean(fallback)}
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
        </>
      ) : null}
      <div className="h-[460px] overflow-hidden rounded-card bg-surface">
        <MapView zones={mapZones} routes={mapRoutes} onMapReady={onMapReady} />
      </div>
    </div>
  );
}
