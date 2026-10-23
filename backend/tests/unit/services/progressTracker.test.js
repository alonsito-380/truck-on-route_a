import { beforeEach, describe, expect, it } from 'vitest';
import * as tracker from '../../../src/services/eta/progressTracker.js';

// Out-and-back on the same street: ~1053 m east, then back west.
const outAndBack = {
  id: 1,
  path: {
    type: 'LineString',
    coordinates: [
      [-99.0, 19.0],
      [-98.99, 19.0],
      [-99.0, 19.0],
    ],
  },
};
const LEG = 1052.6;
const at = (minutes) => new Date(Date.UTC(2026, 9, 23, 14, minutes));
const lngAt = (meters) => -99.0 + (meters / LEG) * 0.01;

describe('progressTracker', () => {
  beforeEach(() => tracker.resetAll());

  it('keeps progress monotonic when the route uses the same street twice', () => {
    tracker.update(7, outAndBack, [lngAt(800), 19.0], at(0));
    tracker.update(7, outAndBack, [lngAt(1040), 19.0], at(1));
    // Coming back west: the same point as before (800 m east) is now ~1305 m along the route.
    const back = tracker.update(7, outAndBack, [lngAt(800), 19.0001], at(2));
    expect(back.progressM).toBeGreaterThan(1250);
    expect(back.progressM).toBeLessThan(1360);
  });

  it('never moves backwards with GPS jitter', () => {
    tracker.update(7, outAndBack, [lngAt(500), 19.0], at(0));
    const jitter = tracker.update(7, outAndBack, [lngAt(490), 19.0], at(1));
    expect(jitter.progressM).toBeCloseTo(500, -1);
  });

  it('keeps the samples of the last 30 minutes', () => {
    tracker.update(7, outAndBack, [lngAt(100), 19.0], at(0));
    tracker.update(7, outAndBack, [lngAt(200), 19.0], at(20));
    const { samples } = tracker.update(7, outAndBack, [lngAt(300), 19.0], at(40));
    expect(samples).toHaveLength(2);
  });

  it('starts over when the assignment changes to another route', () => {
    tracker.update(7, outAndBack, [lngAt(900), 19.0], at(0));
    const otherRoute = { ...outAndBack, id: 2 };
    const fresh = tracker.update(7, otherRoute, [lngAt(100), 19.0], at(1));
    expect(fresh.progressM).toBeCloseTo(100, -1);
    expect(fresh.samples).toHaveLength(1);
  });

  it('re-anchors when the truck starts the route again', () => {
    const lRoute = {
      id: 3,
      path: {
        type: 'LineString',
        coordinates: [
          [-99.0, 19.0],
          [-98.99, 19.0],
          [-98.99, 19.01],
        ],
      },
    };
    tracker.update(9, lRoute, [-98.99, 19.009], at(0));
    const restarted = tracker.update(9, lRoute, [lngAt(50), 19.0], at(1));
    expect(restarted.progressM).toBeCloseTo(50, -1);
  });

  it('forgets a truck on reset', () => {
    tracker.update(7, outAndBack, [lngAt(500), 19.0], at(0));
    tracker.reset(7);
    expect(tracker.get(7, 1)).toBeNull();
  });
});
