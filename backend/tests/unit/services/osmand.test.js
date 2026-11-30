import { describe, expect, it } from 'vitest';
import { parseOsmand, parseTimestamp } from '../../../src/services/gps/osmand.js';

const now = new Date('2026-11-30T18:00:00Z');

describe('OsmAnd parser', () => {
  it('reads unix seconds, milliseconds and "yyyy-MM-dd HH:mm:ss" dates', () => {
    expect(parseTimestamp('1796061600', now)).toBe('2026-11-30T18:00:00.000Z');
    expect(parseTimestamp('1796061600000', now)).toBe('2026-11-30T18:00:00.000Z');
    expect(parseTimestamp('2026-11-30 18:00:00', now)).toBe('2026-11-30T18:00:00.000Z');
    expect(parseTimestamp(undefined, now)).toBe(now.toISOString());
  });

  it('converts knots to km/h, caps glitches and drops unknown values', () => {
    const { deviceUid, key, position } = parseOsmand(
      {
        query: { id: 'GPS-1', lat: '20.1', lon: '-98', speed: '500', bearing: '-1' },
        params: { key: 'k' },
      },
      now,
    );
    expect(deviceUid).toBe('GPS-1');
    expect(key).toBe('k');
    expect(position).toEqual({ lat: 20.1, lng: -98, recordedAt: now.toISOString(), speedKmh: 200 });
  });

  it('reads the Traccar Client 9 JSON body (speed in m/s)', () => {
    const { deviceUid, position } = parseOsmand(
      {
        body: {
          device_id: 'GPS-2',
          location: {
            timestamp: '2026-11-30T17:59:00Z',
            coords: { latitude: 20, longitude: -98, speed: 10, heading: 359.6 },
          },
        },
      },
      now,
    );
    expect(deviceUid).toBe('GPS-2');
    expect(position).toMatchObject({ lat: 20, lng: -98, speedKmh: 36, heading: 0 });
  });
});
