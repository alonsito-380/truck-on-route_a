import { describe, expect, it, vi } from 'vitest';

vi.mock('../../../../src/models/auditLogModel.js', () => ({
  list: vi.fn(async () => ({ items: [{ id: 1 }], total: 31 })),
  listActions: vi.fn(async () => ['truck.create']),
}));

const auditLogModel = await import('../../../../src/models/auditLogModel.js');
const controller = await import('../../../../src/controllers/admin/auditController.js');

describe('admin auditController', () => {
  it('list passes the filters and returns the page', async () => {
    const res = { json: vi.fn() };
    const query = { page: 2, pageSize: 30, action: 'truck.create', userId: 1 };
    await controller.list({ valid: { query } }, res);
    expect(auditLogModel.list).toHaveBeenCalledWith(query);
    expect(res.json).toHaveBeenCalledWith({ items: [{ id: 1 }], page: 2, pageSize: 30, total: 31 });
  });

  it('actions lists the distinct actions for the filter', async () => {
    const res = { json: vi.fn() };
    await controller.actions({}, res);
    expect(res.json).toHaveBeenCalledWith(['truck.create']);
  });
});
