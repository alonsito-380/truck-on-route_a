import { SKETCH, sketchPoints } from './routePath';

/** Mini map of the route in its card: the path in brand green, start and end marked. */
export function RouteSketch({ path, name }) {
  const points = sketchPoints(path);
  if (!points) {
    return (
      <div className="flex h-11 w-full items-center justify-center rounded-control border border-dashed border-outline text-xs text-on-surface-variant">
        Sin recorrido
      </div>
    );
  }
  const [start, end] = [points[0], points.at(-1)];
  return (
    <svg
      role="img"
      aria-label={`Recorrido de ${name}`}
      viewBox={`0 0 ${SKETCH.width} ${SKETCH.height}`}
      className="h-11 w-full rounded-control bg-primary-container/60"
      preserveAspectRatio="xMidYMid meet"
    >
      <polyline
        points={points.map((p) => p.join(',')).join(' ')}
        fill="none"
        className="stroke-primary"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx={start[0]} cy={start[1]} r="3" className="fill-primary" />
      <circle
        cx={end[0]}
        cy={end[1]}
        r="3"
        className="fill-surface stroke-primary"
        strokeWidth="2"
      />
    </svg>
  );
}
