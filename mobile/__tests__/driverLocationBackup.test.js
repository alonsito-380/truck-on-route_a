jest.mock('expo-location', () => ({}));
jest.mock('../services/api', () => ({ api: { post: jest.fn() } }));

const { toPositionBody } = require('../hooks/useDriverLocationBackup');

describe('toPositionBody', () => {
  const now = Date.parse('2026-11-30T18:00:00Z');

  it('converts m/s to km/h and keeps a valid heading', () => {
    const body = toPositionBody(
      {
        coords: { latitude: 20.17, longitude: -98.05, speed: 5, heading: 359.7 },
        timestamp: now - 1000,
      },
      now,
    );
    expect(body).toEqual({
      lat: 20.17,
      lng: -98.05,
      recordedAt: '2026-11-30T17:59:59.000Z',
      speedKmh: 18,
      heading: 0,
    });
  });

  it('drops unknown speed and heading and never sends a future time', () => {
    const body = toPositionBody(
      { coords: { latitude: 1, longitude: 2, speed: -1, heading: -1 }, timestamp: now + 60000 },
      now,
    );
    expect(body).toEqual({ lat: 1, lng: 2, recordedAt: '2026-11-30T18:00:00.000Z' });
  });
});
