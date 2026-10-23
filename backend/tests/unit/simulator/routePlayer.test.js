import { describe, expect, it } from 'vitest';
import { bearing, createRoutePlayer } from '../../../scripts/simulator/routePlayer.js';

// ~1053 m straight east.
const path = {
  type: 'LineString',
  coordinates: [
    [-99.0, 19.0],
    [-98.99, 19.0],
  ],
};
const now = new Date('2026-10-23T15:00:00Z');

const steps = (player, count) => Array.from({ length: count }, () => player.step(now));

describe('routePlayer', () => {
  it('advances speed × interval meters per step and heads east', () => {
    const player = createRoutePlayer(path, { speedKmh: 36, intervalS: 5, stopEveryM: 0 });
    const [first, second] = steps(player, 2);
    expect(first.progressM).toBeCloseTo(50);
    expect(second.progressM).toBeCloseTo(100);
    expect(first.heading).toBe(90);
    expect(first.speedKmh).toBe(36);
    expect(first.recordedAt).toBe(now.toISOString());
  });

  it('stops every N meters for the configured seconds', () => {
    const player = createRoutePlayer(path, {
      speedKmh: 36,
      intervalS: 5,
      stopEveryM: 100,
      stopSeconds: 10,
    });
    const result = steps(player, 5);
    expect(result.map((p) => Math.round(p.progressM))).toEqual([50, 100, 100, 100, 150]);
    expect(result.map((p) => p.speedKmh)).toEqual([36, 36, 0, 0, 36]);
  });

  it('starts at a percentage of the route', () => {
    const player = createRoutePlayer(path, {
      speedKmh: 36,
      intervalS: 5,
      stopEveryM: 0,
      startAtPct: 50,
    });
    expect(player.step(now).progressM).toBeCloseTo(player.totalM / 2 + 50);
  });

  it('pauses once at a percentage of the route', () => {
    const player = createRoutePlayer(path, {
      speedKmh: 360,
      intervalS: 6,
      stopEveryM: 0,
      pauseAtPct: 50,
      pauseSeconds: 400,
    });
    const first = player.step(now);
    expect(first.progressM).toBeCloseTo(player.totalM / 2);
    expect(player.step(now)).toEqual({ type: 'pause', seconds: 400, progressM: first.progressM });
    expect(player.step(now).type).toBe('position');
  });

  it('ends at the last point, or starts again with loop', () => {
    const once = createRoutePlayer(path, { speedKmh: 360, intervalS: 10, stopEveryM: 0 });
    const run = steps(once, 3);
    expect(run[1].progressM).toBeCloseTo(once.totalM);
    expect(run[1].lng).toBeCloseTo(-98.99, 5);
    expect(run[2]).toEqual({ type: 'done' });

    const looping = createRoutePlayer(path, {
      speedKmh: 360,
      intervalS: 10,
      stopEveryM: 0,
      loop: true,
    });
    const again = steps(looping, 3);
    expect(again[2].type).toBe('position');
    expect(again[2].progressM).toBe(0);
  });

  it('computes compass bearings', () => {
    expect(bearing([-99, 19], [-99, 19.01])).toBe(0);
    expect(bearing([-99, 19], [-99.01, 19])).toBe(270);
  });
});
