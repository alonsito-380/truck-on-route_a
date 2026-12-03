import { beforeEach, describe, expect, it, vi } from 'vitest';
import { circlePolygon, makePoint, polygonAreaM2 } from '../../../src/utils/geo.js';

vi.mock('../../../src/config/db.js', () => ({ withTransaction: vi.fn((fn) => fn('conn')) }));
vi.mock('../../../src/models/coloniaModel.js', () => ({
  listAdmin: vi.fn(),
  update: vi.fn(),
  normalizeQuery: (text) => text.toLowerCase(),
}));
vi.mock('../../../src/services/audit/auditService.js', () => ({ record: vi.fn() }));

const coloniaModel = await import('../../../src/models/coloniaModel.js');
const { record } = await import('../../../src/services/audit/auditService.js');
const { repairDegenerateZones } = await import('../../../src/services/colonias/zoneRepair.js');

// "5 de octubre": a polygon whose points are on one line (no area).
const flat = {
  type: 'Polygon',
  coordinates: [
    [
      [-98.05, 20.17],
      [-98.049, 20.17],
      [-98.048, 20.17],
      [-98.05, 20.17],
    ],
  ],
};
const broken = { id: 7, name: '5 de octubre', zone: flat, centroid: makePoint(-98.049, 20.17) };
const healthy = {
  id: 8,
  name: 'Centro',
  zone: circlePolygon([-98.05, 20.18], 300),
  centroid: makePoint(-98.05, 20.18),
};
const outline = circlePolygon([-98.0485, 20.1705], 250, 12);

describe('repairDegenerateZones', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    coloniaModel.listAdmin.mockResolvedValue([broken, healthy]);
  });

  it('gives the colonia without area its OpenStreetMap outline and leaves the rest alone', async () => {
    const lookup = vi.fn(async () => [
      { id: 'node/1', type: 'area', center: [-98.0485, 20.1705], outline: null },
      { id: 'way/2', type: 'area', center: [-98.0485, 20.1705], outline },
    ]);
    const repaired = await repairDegenerateZones({ lookup });
    expect(lookup).toHaveBeenCalledWith('5 de octubre');
    expect(repaired).toEqual([{ id: 7, name: '5 de octubre', source: 'osm-polygon' }]);
    expect(coloniaModel.update).toHaveBeenCalledTimes(1);
    expect(coloniaModel.update.mock.calls[0][2].zone).toBe(outline);
    expect(record.mock.calls[0][1]).toMatchObject({ action: 'colonia.update', entityId: 7 });
  });

  it('uses a 300 m circle around the OpenStreetMap point when there is no outline', async () => {
    const lookup = vi.fn(async () => [
      { id: 'node/1', center: [-98.0485, 20.1705], outline: null },
    ]);
    await repairDegenerateZones({ lookup });
    const { zone } = coloniaModel.update.mock.calls[0][2];
    expect(polygonAreaM2(zone)).toBeCloseTo(Math.PI * 300 ** 2, -4);
  });

  it('never moves the colonia onto a street that shares its name', async () => {
    const lookup = vi.fn(async () => [
      { id: 'way/9', type: 'street', center: [-98.0418, 20.1634], outline: null },
    ]);
    const repaired = await repairDegenerateZones({ lookup });
    expect(repaired[0].source).toBe('centroid');
    const { centroid } = coloniaModel.update.mock.calls[0][2];
    expect(centroid.coordinates[0]).toBeCloseTo(-98.049, 5);
  });

  it('falls back to a circle around the saved center when OpenStreetMap is unavailable', async () => {
    const lookup = vi.fn(async () => {
      throw new Error('503');
    });
    const repaired = await repairDegenerateZones({ lookup });
    expect(repaired[0].source).toBe('centroid');
    const { zone, centroid } = coloniaModel.update.mock.calls[0][2];
    expect(polygonAreaM2(zone)).toBeGreaterThan(200000);
    expect(centroid.coordinates[0]).toBeCloseTo(-98.049, 5);
  });

  it('also repairs a sliver: a long closed line with almost no width', async () => {
    // The real "5 de octubre": ~900 m long and a few meters wide.
    const sliver = {
      type: 'Polygon',
      coordinates: [
        [
          [-98.050799603, 20.175282041],
          [-98.050860863, 20.176202068],
          [-98.059927451, 20.174822025],
          [-98.053035619, 20.175770806],
          [-98.050799603, 20.175282041],
        ],
      ],
    };
    coloniaModel.listAdmin.mockResolvedValue([{ ...broken, zone: sliver }, healthy]);
    const lookup = vi.fn(async () => []);
    const repaired = await repairDegenerateZones({ lookup });
    expect(repaired).toEqual([{ id: 7, name: '5 de octubre', source: 'centroid' }]);
  });

  it('does nothing when every zone has area', async () => {
    coloniaModel.listAdmin.mockResolvedValue([healthy]);
    const lookup = vi.fn();
    expect(await repairDegenerateZones({ lookup })).toEqual([]);
    expect(lookup).not.toHaveBeenCalled();
  });
});
