import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../../../src/models/routeModel.js', () => ({ list: vi.fn(), findAdminById: vi.fn() }));
vi.mock('../../../../src/services/routes/routeService.js', () => ({
  createOrUpdate: vi.fn(async () => ({ route: { id: 9 }, warnings: [] })),
  deactivate: vi.fn(),
}));
vi.mock('../../../../src/services/routes/pathGenerator.js', () => ({
  generatePath: vi.fn(async () => ({ path: null, source: 'osrm', warnings: [] })),
}));

const routeModel = await import('../../../../src/models/routeModel.js');
const routeService = await import('../../../../src/services/routes/routeService.js');
const { generatePath } = await import('../../../../src/services/routes/pathGenerator.js');
const controller = await import('../../../../src/controllers/admin/routeController.js');

function mockRes() {
  const res = {};
  res.status = vi.fn(() => res);
  res.json = vi.fn(() => res);
  res.end = vi.fn(() => res);
  return res;
}

const admin = { id: 1, role: 'admin' };

describe('admin routeController', () => {
  beforeEach(() => vi.clearAllMocks());

  it('generatePath previews the path through the colonias in order', async () => {
    const res = mockRes();
    await controller.generatePath({ valid: { body: { coloniaIds: [3, 1] } } }, res);
    expect(generatePath).toHaveBeenCalledWith([3, 1]);
    expect(res.json).toHaveBeenCalledWith({ path: null, source: 'osrm', warnings: [] });
  });

  it('list pages the routes', async () => {
    routeModel.list.mockResolvedValue([{ id: 1 }, { id: 2 }, { id: 3 }]);
    const res = mockRes();
    await controller.list({ valid: { query: { page: 2, pageSize: 2 } } }, res);
    expect(res.json).toHaveBeenCalledWith({ items: [{ id: 3 }], page: 2, pageSize: 2, total: 3 });
  });

  it('getById answers 404 for an unknown route', async () => {
    routeModel.findAdminById.mockResolvedValue(null);
    await expect(
      controller.getById({ valid: { params: { id: 9 } } }, mockRes()),
    ).rejects.toMatchObject({ status: 404 });
  });

  it('create delegates to the service and answers 201', async () => {
    const res = mockRes();
    await controller.create({ valid: { body: { name: 'Ruta 3' } }, user: admin }, res);
    expect(routeService.createOrUpdate).toHaveBeenCalledWith(null, { name: 'Ruta 3' }, 1);
    expect(res.status).toHaveBeenCalledWith(201);
  });

  it('update turns a used name into 409', async () => {
    routeService.createOrUpdate.mockRejectedValueOnce({ code: 'ER_DUP_ENTRY' });
    await expect(
      controller.update(
        { valid: { params: { id: 9 }, body: { name: 'R' } }, user: admin },
        mockRes(),
      ),
    ).rejects.toMatchObject({ status: 409, fields: { name: expect.any(String) } });
  });

  it('deactivate answers 204', async () => {
    const res = mockRes();
    await controller.deactivate({ valid: { params: { id: 9 } }, user: admin }, res);
    expect(routeService.deactivate).toHaveBeenCalledWith(9, 1);
    expect(res.status).toHaveBeenCalledWith(204);
  });
});
