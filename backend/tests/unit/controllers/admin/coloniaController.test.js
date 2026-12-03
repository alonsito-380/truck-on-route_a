import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../../../src/config/db.js', () => ({ withTransaction: vi.fn((fn) => fn('conn')) }));
vi.mock('../../../../src/models/coloniaModel.js', () => ({
  listAdmin: vi.fn(),
  findById: vi.fn(),
  isValidZone: vi.fn(async () => true),
  insert: vi.fn(async () => 4),
  update: vi.fn(),
  deactivate: vi.fn(),
  listActiveRoutes: vi.fn(async () => []),
}));
vi.mock('../../../../src/services/audit/auditService.js', () => ({ record: vi.fn() }));
vi.mock('../../../../src/services/geo/nominatim.js', () => ({ lookupColonia: vi.fn() }));

const coloniaModel = await import('../../../../src/models/coloniaModel.js');
const { record } = await import('../../../../src/services/audit/auditService.js');
const { lookupColonia } = await import('../../../../src/services/geo/nominatim.js');
const controller = await import('../../../../src/controllers/admin/coloniaController.js');

function mockRes() {
  const res = {};
  res.status = vi.fn(() => res);
  res.json = vi.fn(() => res);
  res.end = vi.fn(() => res);
  return res;
}

const zone = {
  type: 'Polygon',
  coordinates: [
    [
      [0, 0],
      [2, 0],
      [2, 2],
      [0, 2],
      [0, 0],
    ],
  ],
};
const admin = { id: 1, role: 'admin' };

describe('admin coloniaController', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    coloniaModel.findById.mockResolvedValue({ id: 4, name: 'Centro' });
  });

  it('list passes the filter to the model', async () => {
    coloniaModel.listAdmin.mockResolvedValue([{ id: 4 }]);
    const res = mockRes();
    await controller.list({ valid: { query: { q: 'cen' } } }, res);
    expect(coloniaModel.listAdmin).toHaveBeenCalledWith({ q: 'cen' });
    expect(res.json).toHaveBeenCalledWith([{ id: 4 }]);
  });

  it('create saves the zone with its centroid', async () => {
    const res = mockRes();
    await controller.create({ valid: { body: { name: 'Centro', zone } }, user: admin }, res);
    expect(coloniaModel.insert).toHaveBeenCalledWith('conn', {
      name: 'Centro',
      zone,
      centroid: { type: 'Point', coordinates: [1, 1] },
    });
    expect(record.mock.calls[0][1].action).toBe('colonia.create');
    expect(res.status).toHaveBeenCalledWith(201);
  });

  it('create answers 400 for an invalid zone', async () => {
    coloniaModel.isValidZone.mockResolvedValueOnce(false);
    await expect(
      controller.create({ valid: { body: { name: 'X', zone } }, user: admin }, mockRes()),
    ).rejects.toMatchObject({ status: 400, fields: { zone: expect.any(String) } });
    expect(coloniaModel.insert).not.toHaveBeenCalled();
  });

  it('create answers 400 for a zone without area', async () => {
    const flat = {
      type: 'Polygon',
      coordinates: [
        [
          [0, 0],
          [1, 0],
          [2, 0],
          [0, 0],
        ],
      ],
    };
    await expect(
      controller.create({ valid: { body: { name: 'X', zone: flat } }, user: admin }, mockRes()),
    ).rejects.toMatchObject({ status: 400, fields: { zone: expect.any(String) } });
    expect(coloniaModel.insert).not.toHaveBeenCalled();
  });

  it('lookup returns the zones OpenStreetMap suggests for the name', async () => {
    lookupColonia.mockResolvedValueOnce([{ id: 'way/1', kind: 'polygon', zone }]);
    const res = mockRes();
    await controller.lookup({ valid: { query: { name: '5 de Octubre', radiusM: 300 } } }, res);
    expect(lookupColonia).toHaveBeenCalledWith('5 de Octubre', 300);
    expect(res.json).toHaveBeenCalledWith({ results: [{ id: 'way/1', kind: 'polygon', zone }] });
  });

  it('create answers 409 for a used name', async () => {
    coloniaModel.insert.mockRejectedValueOnce({ code: 'ER_DUP_ENTRY' });
    await expect(
      controller.create({ valid: { body: { name: 'Centro', zone } }, user: admin }, mockRes()),
    ).rejects.toMatchObject({ status: 409 });
  });

  it('update of the name only does not touch the zone', async () => {
    await controller.update(
      { valid: { params: { id: 4 }, body: { name: 'Centro Histórico' } }, user: admin },
      mockRes(),
    );
    expect(coloniaModel.isValidZone).not.toHaveBeenCalled();
    expect(coloniaModel.update).toHaveBeenCalledWith('conn', 4, {
      name: 'Centro Histórico',
      zone: undefined,
      centroid: undefined,
    });
  });

  it('deactivate refuses a colonia used by a route', async () => {
    coloniaModel.listActiveRoutes.mockResolvedValueOnce([{ id: 3, name: 'Ruta 3' }]);
    const req = { valid: { params: { id: 4 } }, user: admin };
    await expect(controller.deactivate(req, mockRes())).rejects.toMatchObject({
      status: 409,
      message: /Ruta 3/,
    });
    const res = mockRes();
    await controller.deactivate(req, res);
    expect(coloniaModel.deactivate).toHaveBeenCalledWith('conn', 4);
    expect(res.status).toHaveBeenCalledWith(204);
  });

  it('answers 404 for an unknown colonia', async () => {
    coloniaModel.findById.mockResolvedValue(null);
    await expect(
      controller.update(
        { valid: { params: { id: 9 }, body: { name: 'X' } }, user: admin },
        mockRes(),
      ),
    ).rejects.toMatchObject({ status: 404 });
  });
});
