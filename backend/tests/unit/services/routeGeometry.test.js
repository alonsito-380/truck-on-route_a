import { describe, expect, it } from 'vitest';
import {
  computeColoniaSpan,
  lengthMeters,
  pointAt,
  projectPoint,
} from '../../../src/services/eta/routeGeometry.js';

// L-shaped route: ~1053 m east, then ~1112 m north.
const lRoute = {
  type: 'LineString',
  coordinates: [
    [-99.0, 19.0],
    [-98.99, 19.0],
    [-98.99, 19.01],
  ],
};
const EAST_LEG_M = 1052.6;

const box = (west, south, east, north) => ({
  type: 'Polygon',
  coordinates: [
    [
      [west, south],
      [east, south],
      [east, north],
      [west, north],
      [west, south],
    ],
  ],
});

describe('routeGeometry', () => {
  it('measures the path length in meters', () => {
    expect(lengthMeters(lRoute)).toBeCloseTo(EAST_LEG_M + 1112, -1);
  });

  it('returns the point at a given progress, clamped to the ends', () => {
    const [lng, lat] = pointAt(lRoute, EAST_LEG_M);
    expect(lng).toBeCloseTo(-98.99, 4);
    expect(lat).toBeCloseTo(19.0, 4);
    expect(pointAt(lRoute, -50)).toEqual([-99.0, 19.0]);
    const [endLng, endLat] = pointAt(lRoute, 99999);
    expect(endLng).toBeCloseTo(-98.99, 6);
    expect(endLat).toBeCloseTo(19.01, 6);
  });

  it('computes where the path enters and leaves each colonia', () => {
    const first = computeColoniaSpan(lRoute, box(-98.997, 18.999, -98.993, 19.001));
    expect(first.entryProgressM).toBeGreaterThan(305);
    expect(first.entryProgressM).toBeLessThan(326);
    expect(first.exitProgressM).toBeGreaterThan(726);
    expect(first.exitProgressM).toBeLessThan(747);

    const second = computeColoniaSpan(lRoute, box(-98.991, 19.004, -98.989, 19.006));
    expect(second.entryProgressM).toBeGreaterThan(EAST_LEG_M + 435);
    expect(second.entryProgressM).toBeLessThan(EAST_LEG_M + 455);
    expect(second.exitProgressM).toBeGreaterThan(EAST_LEG_M + 657);
    expect(second.exitProgressM).toBeLessThan(EAST_LEG_M + 678);
  });

  it('returns null when the path never crosses the colonia', () => {
    expect(computeColoniaSpan(lRoute, box(-98.9, 19.1, -98.8, 19.2))).toBeNull();
  });

  it('limits the projection to a window on routes that reuse the same street', () => {
    const outAndBack = {
      type: 'LineString',
      coordinates: [
        [-99.0, 19.0],
        [-98.99, 19.0],
        [-99.0, 19.0],
      ],
    };
    const nearMiddle = [-98.995, 19.0001];

    const unbounded = projectPoint(outAndBack, nearMiddle);
    expect(unbounded.progressM).toBeCloseTo(EAST_LEG_M / 2, -1);

    const windowed = projectPoint(outAndBack, nearMiddle, { fromM: 1300, toM: 3500 });
    expect(windowed.progressM).toBeCloseTo(EAST_LEG_M * 1.5, -1);
    expect(windowed.distanceM).toBeLessThan(15);
  });
});
