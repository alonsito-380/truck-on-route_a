import { describe, expect, it } from 'vitest';
import { displayStatus } from '../../../src/services/trucks/displayStatus.js';

const now = new Date('2026-10-23T15:00:00Z');
const minutesAgo = (m) => new Date(now.getTime() - m * 60 * 1000);

describe('displayStatus', () => {
  it('shows maintenance and out of service as out_of_service', () => {
    for (const status of ['maintenance', 'out_of_service']) {
      expect(displayStatus({ status, lastReceivedAt: minutesAgo(1) }, { now })).toBe(
        'out_of_service',
      );
    }
  });

  it('marks no_signal after more than 5 minutes without a position', () => {
    const truck = { status: 'active', lastReceivedAt: minutesAgo(5.1) };
    expect(displayStatus(truck, { now, hasAssignment: true })).toBe('no_signal');
  });

  it('marks no_signal when the truck never sent a position', () => {
    expect(displayStatus({ status: 'active', lastReceivedAt: null }, { now })).toBe('no_signal');
  });

  it('is on_route with a current assignment and idle without one', () => {
    const truck = { status: 'active', lastReceivedAt: minutesAgo(4.9) };
    expect(displayStatus(truck, { now, hasAssignment: true })).toBe('on_route');
    expect(displayStatus(truck, { now, hasAssignment: false })).toBe('idle');
  });

  it('never shows retired trucks', () => {
    expect(displayStatus({ status: 'retired', lastReceivedAt: minutesAgo(1) }, { now })).toBeNull();
  });
});
