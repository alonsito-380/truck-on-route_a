import { afterEach, describe, expect, it, vi } from 'vitest';
import { routeThrough } from '../../../../src/services/geo/osrm.js';

const stops = [
  [-98.055, 20.175],
  [-98.05, 20.18],
];

describe('osrm routeThrough', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('asks OSRM for a driving route through the stops in order and returns its line', async () => {
    const fetchMock = vi.fn(async () => ({
      ok: true,
      json: async () => ({
        code: 'Ok',
        routes: [
          {
            geometry: {
              type: 'LineString',
              coordinates: [
                [-98.055, 20.175],
                [-98.055, 20.175],
                [-98.0521234567, 20.1779],
                [-98.05, 20.18],
              ],
            },
          },
        ],
      }),
    }));
    vi.stubGlobal('fetch', fetchMock);
    const result = await routeThrough(stops);
    const url = new URL(fetchMock.mock.calls[0][0]);
    expect(url.origin).toBe('https://router.project-osrm.org');
    expect(url.pathname).toBe('/route/v1/driving/-98.055,20.175;-98.05,20.18');
    expect(url.searchParams.get('geometries')).toBe('geojson');
    expect(result.source).toBe('osrm');
    expect(result.path.coordinates).toEqual([
      [-98.055, 20.175],
      [-98.052123, 20.1779],
      [-98.05, 20.18],
    ]);
  });

  it('joins the stops with straight lines when OSRM does not answer', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new Error('timeout');
      }),
    );
    const result = await routeThrough(stops);
    expect(result).toEqual({
      source: 'straight',
      path: { type: 'LineString', coordinates: stops },
    });
  });

  it('joins the stops with straight lines when OSRM finds no route', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: true, json: async () => ({ code: 'NoRoute' }) })),
    );
    expect((await routeThrough(stops)).source).toBe('straight');
  });

  it('joins the stops with straight lines on an HTTP error', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: false, status: 429 })),
    );
    expect((await routeThrough(stops)).source).toBe('straight');
  });
});
