import { describe, expect, it } from 'vitest';
import {
  colonyEta,
  etaRank,
  homeEta,
  toEtaMinutes,
} from '../../../src/services/eta/etaCalculator.js';
import { estimateSpeedMps } from '../../../src/services/eta/speedEstimator.js';

const colonia = { entryProgressM: 1200, exitProgressM: 1800 };

describe('colonyEta', () => {
  it('is (entry − progress) / speed while approaching', () => {
    expect(colonyEta({ ...colonia, progressM: 600, speedMps: 2 })).toEqual({
      status: 'approaching',
      etaSeconds: 300,
    });
  });

  it('rounds the seconds up', () => {
    expect(colonyEta({ ...colonia, progressM: 1199, speedMps: 3 }).etaSeconds).toBe(1);
  });

  it('is inside between the entry and the exit of the colonia', () => {
    expect(colonyEta({ ...colonia, progressM: 1500, speedMps: 2 })).toEqual({ status: 'inside' });
  });

  it('is passed after the exit, with the time it entered', () => {
    const enteredAt = new Date('2026-10-23T14:05:00Z');
    expect(
      colonyEta({ ...colonia, progressM: 1900, speedMps: 2, visit: { enteredAt, leftAt: null } }),
    ).toEqual({ status: 'passed', passedAt: enteredAt });
  });

  it('is passed when the visit already has left_at, even if progress lags', () => {
    const visit = { enteredAt: new Date(), leftAt: new Date() };
    expect(colonyEta({ ...colonia, progressM: 1500, speedMps: 2, visit }).status).toBe('passed');
  });
});

describe('homeEta', () => {
  it('uses the projection of the home on the path', () => {
    expect(homeEta({ progressM: 1000, speedMps: 2, homeProgressM: 1300 })).toEqual({
      status: 'approaching',
      etaSeconds: 150,
      homeProgressM: 1300,
    });
    expect(homeEta({ progressM: 1400, speedMps: 2, homeProgressM: 1300 }).status).toBe('passed');
  });
});

describe('toEtaMinutes', () => {
  it('rounds up with a minimum of 1 minute', () => {
    expect(toEtaMinutes(1)).toBe(1);
    expect(toEtaMinutes(60)).toBe(1);
    expect(toEtaMinutes(61)).toBe(2);
    expect(toEtaMinutes(0)).toBe(1);
  });
});

describe('etaRank', () => {
  it('orders inside before approaching before passed', () => {
    const ranks = [
      etaRank({ status: 'passed' }),
      etaRank({ status: 'approaching', etaSeconds: 90 }),
      etaRank({ status: 'inside' }),
    ];
    expect([...ranks].sort((a, b) => a - b)).toEqual([0, 90, Number.POSITIVE_INFINITY]);
  });
});

describe('estimateSpeedMps', () => {
  const minute = 60 * 1000;

  it('uses the default speed with less than 5 minutes of history', () => {
    const samples = [
      { t: 0, progressM: 0 },
      { t: 4 * minute, progressM: 900 },
    ];
    expect(estimateSpeedMps(samples, 10)).toBeCloseTo(10 / 3.6);
  });

  it('averages progress over time, stops included', () => {
    const samples = [
      { t: 0, progressM: 0 },
      { t: 5 * minute, progressM: 600 },
      { t: 10 * minute, progressM: 600 },
    ];
    expect(estimateSpeedMps(samples, 10)).toBeCloseTo(1);
  });

  it('falls back to the default when the truck did not advance', () => {
    const samples = [
      { t: 0, progressM: 500 },
      { t: 10 * minute, progressM: 500 },
    ];
    expect(estimateSpeedMps(samples, 18)).toBeCloseTo(5);
  });
});
