import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../../src/models/coloniaModel.js', async (importOriginal) => ({
  ...(await importOriginal()),
  listActive: vi.fn(async () => [
    { id: 1, name: 'Santa Catarina', centroid: { type: 'Point', coordinates: [-98.05, 20.17] } },
    { id: 2, name: '5 de Octubre', centroid: { type: 'Point', coordinates: [-98.06, 20.18] } },
  ]),
}));
// A plain function, not vi.fn: vitest 4 reports a rejected promise returned by a spy as an
// unhandled error even when the code catches it.
const osm = { impl: async () => [], calls: 0 };
vi.mock('../../../src/services/geo/nominatim.js', () => ({
  findCandidates: (...args) => {
    osm.calls += 1;
    return osm.impl(...args);
  },
}));

const { searchPlaces, similarity } = await import('../../../src/services/geo/placeSearch.js');

describe('similarity', () => {
  it.each([
    ['santa cata', 'Santa Catarina'],
    ['Santa Catalina', 'Santa Catarina'],
    ['octubre', '5 de Octubre'],
  ])('%s matches %s', (query, name) => {
    expect(similarity(query, name)).toBeGreaterThanOrEqual(0.75);
  });

  it('does not match unrelated names', () => {
    expect(similarity('centro', 'Santa Catarina')).toBeLessThan(0.75);
  });
});

describe('searchPlaces', () => {
  beforeEach(() => {
    osm.impl = async () => [];
    osm.calls = 0;
  });

  it('puts registered colonias first and adds real places from OpenStreetMap', async () => {
    osm.impl = async () => [
      {
        id: 'node/1',
        label: 'Centro, Huauchinango, Puebla, 73160, México',
        type: 'area',
        center: [-98.05, 20.17],
      },
      { id: 'way/2', label: 'Calle Centro, Huauchinango', type: 'street', center: [-98, 20] },
    ];
    const results = await searchPlaces('centro');
    expect(results).toEqual([
      {
        id: 'node/1',
        name: 'Centro',
        label: 'Centro, Huauchinango',
        source: 'place',
        center: { lng: -98.05, lat: 20.17 },
      },
    ]);
  });

  it('is typo tolerant and still answers when OpenStreetMap fails', async () => {
    osm.impl = async () => {
      throw new Error('down');
    };
    const results = await searchPlaces('Santa Catalina');
    expect(results[0]).toMatchObject({ name: 'Santa Catarina', source: 'colonia', coloniaId: 1 });
  });

  it('does not ask OpenStreetMap for one or two letters', async () => {
    await searchPlaces('sa');
    expect(osm.calls).toBe(0);
  });
});
