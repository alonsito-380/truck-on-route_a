import { describe, expect, it } from 'vitest';
import {
  circlePolygon,
  isDegenerateZone,
  polygonAreaM2,
  polygonCentroid,
} from '../../../src/utils/geo.js';

describe('geo circle and area', () => {
  it('circlePolygon is closed, has the asked vertices and the right area', () => {
    const circle = circlePolygon([-98.05, 20.18], 300, 64);
    const ring = circle.coordinates[0];
    expect(ring).toHaveLength(65);
    expect(ring[0]).toEqual(ring[64]);
    expect(polygonAreaM2(circle)).toBeCloseTo(Math.PI * 300 ** 2, -3);
    expect(polygonCentroid(circle).coordinates[0]).toBeCloseTo(-98.05, 5);
  });

  it('a polygon whose points lie on one line has no area', () => {
    const line = {
      type: 'Polygon',
      coordinates: [
        [
          [-98.05, 20.17],
          [-98.04, 20.17],
          [-98.03, 20.17],
          [-98.05, 20.17],
        ],
      ],
    };
    expect(polygonAreaM2(line)).toBeLessThan(1);
    expect(polygonAreaM2(null)).toBe(0);
  });

  it('isDegenerateZone accepts real colonias and rejects slivers', () => {
    expect(isDegenerateZone(circlePolygon([-98.05, 20.18], 300))).toBe(false);
    const strip = (widthDeg) => ({
      type: 'Polygon',
      coordinates: [
        [
          [-98.06, 20.18],
          [-98.05, 20.18],
          [-98.05, 20.18 + widthDeg],
          [-98.06, 20.18 + widthDeg],
          [-98.06, 20.18],
        ],
      ],
    });
    expect(isDegenerateZone(strip(0.002))).toBe(false); // ~1 km × 220 m
    expect(isDegenerateZone(strip(0.00005))).toBe(true); // ~1 km × 5 m
  });
});
