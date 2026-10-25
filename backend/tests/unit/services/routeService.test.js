import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../../src/config/db.js', () => ({ withTransaction: vi.fn((fn) => fn('conn')) }));
vi.mock('../../../src/models/routeModel.js', () => ({
  findAdminById: vi.fn(),
  insert: vi.fn(async () => 9),
  update: vi.fn(),
  deactivate: vi.fn(),
  replaceColonias: vi.fn(),
  replaceSchedules: vi.fn(),
}));
vi.mock('../../../src/models/coloniaModel.js', () => ({ findManyWithZone: vi.fn() }));
vi.mock('../../../src/models/assignmentModel.js', () => ({ findActiveByRoute: vi.fn() }));
vi.mock('../../../src/services/audit/auditService.js', () => ({ record: vi.fn() }));
vi.mock('../../../src/services/eta/routeCache.js', () => ({ invalidate: vi.fn() }));
vi.mock('../../../src/services/eta/progressTracker.js', () => ({ reset: vi.fn() }));
vi.mock('../../../src/sockets/emitters.js', () => ({
  emitToAdmins: vi.fn(),
  emitToRoute: vi.fn(),
}));
vi.mock('../../../src/sockets/coloniaHandlers.js', () => ({
  refreshColoniaMembership: vi.fn(async () => {}),
}));

const routeModel = await import('../../../src/models/routeModel.js');
const coloniaModel = await import('../../../src/models/coloniaModel.js');
const assignmentModel = await import('../../../src/models/assignmentModel.js');
const { record } = await import('../../../src/services/audit/auditService.js');
const { invalidate } = await import('../../../src/services/eta/routeCache.js');
const progressTracker = await import('../../../src/services/eta/progressTracker.js');
const { emitToRoute } = await import('../../../src/sockets/emitters.js');
const { refreshColoniaMembership } = await import('../../../src/sockets/coloniaHandlers.js');
const routeService = await import('../../../src/services/routes/routeService.js');

const box = (west, east) => ({
  type: 'Polygon',
  coordinates: [
    [
      [west, 18.999],
      [east, 18.999],
      [east, 19.001],
      [west, 19.001],
      [west, 18.999],
    ],
  ],
});
const path = {
  type: 'LineString',
  coordinates: [
    [-99.0, 19.0],
    [-98.99, 19.0],
  ],
};
const zones = [
  { id: 1, name: 'Centro', zone: box(-98.998, -98.996) },
  { id: 2, name: 'La Loma', zone: box(-98.994, -98.992) },
  { id: 3, name: 'Lejana', zone: box(-98.9, -98.89) },
];
const input = (colonias) => ({
  name: 'Ruta 3',
  path,
  colonias,
  schedules: [{ weekday: 1, startTime: '06:00', endTime: '10:00' }],
});

describe('routeService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    coloniaModel.findManyWithZone.mockImplementation(async (ids) =>
      zones.filter((z) => ids.includes(z.id)),
    );
    routeModel.findAdminById.mockResolvedValue({ id: 9, name: 'Ruta 3', colonias: [] });
    assignmentModel.findActiveByRoute.mockResolvedValue(null);
  });

  it('creates the route with the entry and exit of each colonia', async () => {
    const result = await routeService.createOrUpdate(
      null,
      input([
        { coloniaId: 1, position: 1 },
        { coloniaId: 2, position: 2 },
      ]),
      5,
    );
    expect(result.warnings).toEqual([]);
    const rows = routeModel.replaceColonias.mock.calls[0][2];
    expect(rows.map((r) => r.coloniaId)).toEqual([1, 2]);
    expect(rows[0].entryProgressM).toBeGreaterThan(150);
    expect(rows[1].entryProgressM).toBeGreaterThan(rows[0].exitProgressM);
    expect(routeModel.insert.mock.calls[0][1].pathLengthM).toBeGreaterThan(1000);
    expect(record).toHaveBeenCalledWith(
      'conn',
      expect.objectContaining({ action: 'route.create', entityId: 9, userId: 5 }),
    );
    expect(invalidate).toHaveBeenCalledWith(9);
    expect(emitToRoute).toHaveBeenCalledWith(9, 'route:changed', { routeId: 9 });
  });

  it('answers 422 with the name of a colonia the path does not cross', async () => {
    await expect(
      routeService.createOrUpdate(null, input([{ coloniaId: 3, position: 1 }]), 5),
    ).rejects.toMatchObject({ status: 422, code: 'BUSINESS_RULE', message: /Lejana/ });
    expect(routeModel.insert).not.toHaveBeenCalled();
  });

  it('answers 422 for a colonia that does not exist', async () => {
    await expect(
      routeService.createOrUpdate(null, input([{ coloniaId: 44, position: 1 }]), 5),
    ).rejects.toMatchObject({ status: 422 });
  });

  it('warns when the order does not match the path, but saves', async () => {
    const result = await routeService.createOrUpdate(
      null,
      input([
        { coloniaId: 2, position: 1 },
        { coloniaId: 1, position: 2 },
      ]),
      5,
    );
    expect(result.warnings).toEqual([{ code: 'COLONIA_ORDER_MISMATCH', coloniaId: 1 }]);
    expect(routeModel.replaceColonias).toHaveBeenCalled();
  });

  it('rejects a path that is too short', async () => {
    const tiny = { type: 'LineString', coordinates: [path.coordinates[0], [-98.99999, 19.0]] };
    await expect(
      routeService.createOrUpdate(null, { ...input([]), path: tiny }, 5),
    ).rejects.toMatchObject({ status: 400 });
  });

  it('update keeps the fields not sent, resets the truck and refreshes old and new colonias', async () => {
    routeModel.findAdminById.mockResolvedValue({
      id: 9,
      name: 'Ruta 3',
      path,
      colonias: [{ id: 1, position: 1 }],
      schedules: [{ weekday: 2, startTime: '07:00', endTime: '09:00' }],
    });
    assignmentModel.findActiveByRoute.mockResolvedValue({ truckId: 7 });
    await routeService.createOrUpdate(9, { colonias: [{ coloniaId: 2, position: 1 }] }, 5);
    expect(routeModel.update).toHaveBeenCalledWith('conn', 9, expect.objectContaining({ path }));
    expect(routeModel.replaceSchedules).toHaveBeenCalledWith('conn', 9, [
      { weekday: 2, startTime: '07:00', endTime: '09:00' },
    ]);
    expect(progressTracker.reset).toHaveBeenCalledWith(7);
    expect(refreshColoniaMembership.mock.calls.map((c) => c[0]).sort()).toEqual([1, 2]);
  });

  it('update answers 404 for an unknown route', async () => {
    routeModel.findAdminById.mockResolvedValue(null);
    await expect(routeService.createOrUpdate(4, { name: 'X' }, 5)).rejects.toMatchObject({
      status: 404,
    });
  });

  it('deactivate refuses a route that has a truck assigned', async () => {
    routeModel.findAdminById.mockResolvedValue({ id: 9, colonias: [], assignment: { id: 1 } });
    await expect(routeService.deactivate(9, 5)).rejects.toMatchObject({ status: 409 });
    routeModel.findAdminById.mockResolvedValue({ id: 9, colonias: [], assignment: null });
    await routeService.deactivate(9, 5);
    expect(routeModel.deactivate).toHaveBeenCalledWith('conn', 9);
    expect(record).toHaveBeenCalledWith(
      'conn',
      expect.objectContaining({ action: 'route.delete' }),
    );
  });
});
