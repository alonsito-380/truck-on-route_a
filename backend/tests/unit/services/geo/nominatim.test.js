import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../../../src/models/geocodeCacheModel.js', () => ({
  find: vi.fn(async () => null),
  save: vi.fn(),
}));

const geocodeCache = await import('../../../../src/models/geocodeCacheModel.js');
const nominatim = await import('../../../../src/services/geo/nominatim.js');

// ~400 m square in Huauchinango.
const r6 = (value) => Math.round(value * 1e6) / 1e6;
const square = (west = -98.055, south = 20.175, size = 0.004) => [
  [west, south],
  [r6(west + size), south],
  [r6(west + size), r6(south + size)],
  [west, r6(south + size)],
  [west, south],
];

const polygonItem = {
  osm_type: 'way',
  osm_id: 11,
  category: 'place',
  display_name: '5 de Octubre, Huauchinango, Puebla, México',
  lat: '20.177',
  lon: '-98.053',
  geojson: { type: 'Polygon', coordinates: [square(), square(-98.054, 20.176, 0.001)] },
};
const pointItem = {
  osm_type: 'node',
  osm_id: 22,
  category: 'place',
  display_name: 'La Loma, Huauchinango',
  lat: '20.18',
  lon: '-98.05',
  geojson: { type: 'Point', coordinates: [-98.05, 20.18] },
};

function reply(items, ok = true) {
  return { ok, status: ok ? 200 : 500, json: async () => items };
}

describe('nominatim', () => {
  let fetchMock;
  beforeEach(() => {
    vi.clearAllMocks();
    nominatim.resetThrottle();
    fetchMock = vi.fn(async () => reply([polygonItem]));
    vi.stubGlobal('fetch', fetchMock);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('asks for the name in Huauchinango, with its own User-Agent and the outline', async () => {
    await nominatim.lookupColonia('5 de Octubre');
    const [url, options] = fetchMock.mock.calls[0];
    const params = new URL(url).searchParams;
    expect(params.get('q')).toBe('5 de Octubre, Huauchinango, Puebla, México');
    expect(params.get('polygon_geojson')).toBe('1');
    expect(params.get('bounded')).toBe('1');
    expect(params.get('viewbox')).toMatch(/^-98\.\d+,20\.\d+,-97\.\d+,20\.\d+$/);
    expect(options.headers['User-Agent']).toMatch(/Recoleccion/);
  });

  it('uses the outline as the zone, without its holes', async () => {
    const [result] = await nominatim.lookupColonia('5 de Octubre');
    expect(result).toMatchObject({ id: 'way/11', kind: 'polygon', radiusM: null });
    expect(result.zone.coordinates).toEqual([square()]);
    expect(result.center).toEqual({ type: 'Point', coordinates: [-98.053, 20.177] });
  });

  it('turns a point into a circle of the chosen radius', async () => {
    fetchMock.mockResolvedValueOnce(reply([pointItem]));
    const [result] = await nominatim.lookupColonia('La Loma', 500);
    expect(result).toMatchObject({ kind: 'point', radiusM: 500 });
    const ring = result.zone.coordinates[0];
    expect(ring[0]).toEqual(ring[ring.length - 1]);
    // East edge: 500 m from the center.
    expect((ring[0][0] - -98.05) * 111320 * Math.cos((20.18 * Math.PI) / 180)).toBeCloseTo(500, -1);
  });

  it('keeps the largest polygon of a MultiPolygon and treats a polygon without area as a point', async () => {
    const tiny = square(-98.05, 20.18, 0.00001);
    fetchMock.mockResolvedValueOnce(
      reply([
        {
          ...polygonItem,
          geojson: {
            type: 'MultiPolygon',
            coordinates: [[square(-98.06, 20.17, 0.001)], [square()]],
          },
        },
        { ...pointItem, geojson: { type: 'Polygon', coordinates: [tiny] } },
      ]),
    );
    const [big, degenerate] = await nominatim.lookupColonia('Centro');
    expect(big.zone.coordinates).toEqual([square()]);
    expect(degenerate.kind).toBe('point');
  });

  it('lists colonia-like areas before streets that share the name', async () => {
    const street = {
      ...pointItem,
      osm_type: 'way',
      osm_id: 33,
      category: 'highway',
      display_name: 'Calle 5 de Octubre, Huauchinango',
    };
    fetchMock.mockResolvedValueOnce(reply([street, polygonItem]));
    const results = await nominatim.lookupColonia('5 de Octubre');
    expect(results.map((r) => [r.id, r.type])).toEqual([
      ['way/11', 'area'],
      ['way/33', 'street'],
    ]);
  });

  it('returns several results so the admin can choose, and caches them', async () => {
    fetchMock.mockResolvedValueOnce(reply([polygonItem, pointItem]));
    const results = await nominatim.lookupColonia('Centro');
    expect(results).toHaveLength(2);
    expect(geocodeCache.save).toHaveBeenCalledWith('colonia:v2:centro', expect.any(Array));
  });

  it('answers from the cache without calling Nominatim', async () => {
    geocodeCache.find.mockResolvedValueOnce([
      { id: 'node/22', label: 'La Loma', type: 'area', center: [-98.05, 20.18], outline: null },
    ]);
    const [result] = await nominatim.lookupColonia('La Loma');
    expect(fetchMock).not.toHaveBeenCalled();
    expect(result.kind).toBe('point');
    expect(geocodeCache.find).toHaveBeenCalledWith('colonia:v2:la loma');
  });

  it('tries the bare name when the name with the city finds nothing', async () => {
    vi.useFakeTimers();
    fetchMock.mockResolvedValueOnce(reply([])).mockResolvedValueOnce(reply([pointItem]));
    const promise = nominatim.lookupColonia('La Loma');
    await vi.advanceTimersByTimeAsync(2000);
    const results = await promise;
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(new URL(fetchMock.mock.calls[1][0]).searchParams.get('q')).toBe('La Loma');
    expect(results).toHaveLength(1);
  });

  it('returns an empty list (cached) when nothing is found', async () => {
    vi.useFakeTimers();
    fetchMock.mockResolvedValue(reply([]));
    const promise = nominatim.lookupColonia('No existe');
    await vi.advanceTimersByTimeAsync(2000);
    expect(await promise).toEqual([]);
    expect(geocodeCache.save).toHaveBeenCalledWith('colonia:v2:no existe', []);
  });

  it('never sends two requests less than a second apart', async () => {
    vi.useFakeTimers();
    const first = nominatim.lookupColonia('Uno');
    const second = nominatim.lookupColonia('Dos');
    await vi.advanceTimersByTimeAsync(0);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1000);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(200);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    await Promise.all([first, second]);
  });

  it('answers 503 when Nominatim fails, and does not cache the failure', async () => {
    fetchMock.mockResolvedValueOnce(reply(null, false));
    await expect(nominatim.lookupColonia('Centro')).rejects.toMatchObject({
      status: 503,
      code: 'GEOCODER_UNAVAILABLE',
    });
    expect(geocodeCache.save).not.toHaveBeenCalled();
  });
});
