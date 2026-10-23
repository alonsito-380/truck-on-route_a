// Pure geometry helpers over a route path (GeoJSON LineString). Distances are in meters
// measured along the path ("progress").
import along from '@turf/along';
import booleanPointInPolygon from '@turf/boolean-point-in-polygon';
import { lineString, point as turfPoint, polygon as turfPolygon } from '@turf/helpers';
import length from '@turf/length';
import lineSliceAlong from '@turf/line-slice-along';
import nearestPointOnLine from '@turf/nearest-point-on-line';
import { haversineMeters } from '../../utils/geo.js';

const SAMPLE_STEP_M = 5;
const METERS = { units: 'meters' };

const asLine = (path) => lineString(path.coordinates);

export function lengthMeters(path) {
  return length(asLine(path), METERS);
}

/** Point ([lng, lat]) at the given progress along the path, clamped to its ends. */
export function pointAt(path, meters) {
  const total = lengthMeters(path);
  const clamped = Math.min(Math.max(meters, 0), total);
  return along(asLine(path), clamped, METERS).geometry.coordinates;
}

/** Walks the path every `step` meters, yielding { progressM, position }. */
function* samplePath(coordinates, step) {
  let traveled = 0;
  let nextSample = 0;
  for (let i = 0; i < coordinates.length - 1; i += 1) {
    const [start, end] = [coordinates[i], coordinates[i + 1]];
    const segment = haversineMeters(start, end);
    while (segment > 0 && nextSample <= traveled + segment) {
      const t = (nextSample - traveled) / segment;
      yield {
        progressM: nextSample,
        position: [start[0] + (end[0] - start[0]) * t, start[1] + (end[1] - start[1]) * t],
      };
      nextSample += step;
    }
    traveled += segment;
  }
  yield { progressM: traveled, position: coordinates[coordinates.length - 1] };
}

/**
 * First and last progress where the path is inside the colonia zone, or null when the path
 * never enters it.
 */
export function computeColoniaSpan(path, zone, step = SAMPLE_STEP_M) {
  const polygon = turfPolygon(zone.coordinates);
  let entry = null;
  let exit = null;
  for (const { progressM, position } of samplePath(path.coordinates, step)) {
    if (booleanPointInPolygon(turfPoint(position), polygon)) {
      if (entry === null) entry = progressM;
      exit = progressM;
    }
  }
  if (entry === null) return null;
  return { entryProgressM: Math.round(entry), exitProgressM: Math.round(exit) };
}

/**
 * Projects a point ([lng, lat]) onto the path, searching only between fromM and toM so that
 * progress stays monotonic on routes that use the same street twice.
 * Returns { progressM, distanceM } where distanceM is how far the point is from the path.
 */
export function projectPoint(path, position, { fromM = 0, toM = Infinity } = {}) {
  const total = lengthMeters(path);
  const start = Math.min(Math.max(fromM, 0), total);
  const end = Math.min(Math.max(toM, start), total);
  const line = asLine(path);
  const slice = end - start < 1 ? line : lineSliceAlong(line, start, end, METERS);
  const offset = end - start < 1 ? 0 : start;
  const nearest = nearestPointOnLine(slice, turfPoint(position), METERS);
  return {
    progressM: offset + nearest.properties.totalDistance,
    distanceM: nearest.properties.pointDistance,
  };
}
