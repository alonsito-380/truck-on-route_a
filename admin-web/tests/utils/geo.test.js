import { describe, expect, it } from 'vitest';
import { formatDistance, moveItem } from '../../src/components/routes/routePath';
import { circlePolygon } from '../../src/utils/geo';

describe('route and zone helpers', () => {
  it('circlePolygon is a closed ring of the given radius', () => {
    const ring = circlePolygon([-98.05, 20.18], 300).coordinates[0];
    expect(ring).toHaveLength(33);
    expect(ring[0]).toEqual(ring[32]);
    expect((ring[8][1] - 20.18) * 111195).toBeCloseTo(300, -1);
  });

  it('moveItem moves one colonia', () => {
    expect(moveItem([1, 2, 3], 0, 2)).toEqual([2, 3, 1]);
  });

  it('formatDistance shows meters or kilometers', () => {
    const line = (lat2) => ({
      type: 'LineString',
      coordinates: [
        [-98.05, 20.18],
        [-98.05, lat2],
      ],
    });
    expect(formatDistance(line(20.184))).toBe('445 m');
    expect(formatDistance(line(20.2))).toBe('2.2 km');
  });
});
