import { beforeEach, describe, expect, it, vi } from 'vitest';
import { circlePolygon, makePoint } from '../../../src/utils/geo.js';

vi.mock('../../../src/models/coloniaModel.js', () => ({ findManyWithZone: vi.fn() }));
vi.mock('../../../src/services/geo/osrm.js', () => ({ routeThrough: vi.fn() }));

const coloniaModel = await import('../../../src/models/coloniaModel.js');
const { routeThrough } = await import('../../../src/services/geo/osrm.js');
const { generatePath, waypointsFor } =
  await import('../../../src/services/routes/pathGenerator.js');
const { computeColoniaSpan } = await import('../../../src/services/eta/routeGeometry.js');

const colonia = (id, lng, lat) => ({
  id,
  name: `Colonia ${id}`,
  centroid: makePoint(lng, lat),
  zone: circlePolygon([lng, lat], 300),
});
const a = colonia(1, -98.06, 20.17);
const b = colonia(2, -98.05, 20.18);

describe('pathGenerator', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    coloniaModel.findManyWithZone.mockResolvedValue([b, a]);
    routeThrough.mockImplementation(async (waypoints) => ({
      path: { type: 'LineString', coordinates: waypoints },
      source: 'osrm',
    }));
  });

  it('routes through the center of each colonia in the chosen order', async () => {
    const result = await generatePath([1, 2]);
    expect(routeThrough).toHaveBeenCalledWith([
      [-98.06, 20.17],
      [-98.05, 20.18],
    ]);
    expect(result.source).toBe('osrm');
    expect(result.warnings).toEqual([]);
    expect(result.pathLengthM).toBeGreaterThan(1000);
  });

  it('the generated path gives every colonia an entry and exit for the ETA', async () => {
    const { path } = await generatePath([1, 2]);
    const spanA = computeColoniaSpan(path, a.zone);
    const spanB = computeColoniaSpan(path, b.zone);
    expect(spanA.entryProgressM).toBe(0);
    expect(spanB.entryProgressM).toBeGreaterThan(spanA.exitProgressM);
  });

  it('crosses a single colonia instead of standing on its center', () => {
    const stops = waypointsFor([a]);
    expect(stops).toHaveLength(3);
    expect(stops[1]).toEqual([-98.06, 20.17]);
    expect(stops[0]).not.toEqual(stops[2]);
  });

  it('warns when OSRM did not answer (straight lines)', async () => {
    routeThrough.mockImplementationOnce(async (waypoints) => ({
      path: { type: 'LineString', coordinates: waypoints },
      source: 'straight',
    }));
    const result = await generatePath([1, 2]);
    expect(result.warnings).toContainEqual({ code: 'ROUTER_UNAVAILABLE' });
  });

  it('warns about a colonia the streets do not cross', async () => {
    routeThrough.mockResolvedValueOnce({
      path: {
        type: 'LineString',
        coordinates: [
          [-98.06, 20.17],
          [-98.07, 20.16],
        ],
      },
      source: 'osrm',
    });
    const result = await generatePath([1, 2]);
    expect(result.warnings).toEqual([{ code: 'COLONIA_NOT_CROSSED', coloniaId: 2 }]);
  });

  it('answers 422 for a colonia that no longer exists', async () => {
    await expect(generatePath([1, 9])).rejects.toMatchObject({ status: 422 });
    expect(routeThrough).not.toHaveBeenCalled();
  });
});
