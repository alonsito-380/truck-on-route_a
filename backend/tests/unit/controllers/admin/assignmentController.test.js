import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../../../src/services/assignments/assignmentService.js', () => ({
  assign: vi.fn(async () => ({ id: 1, routeId: 3, truckId: 7, driverId: 12 })),
  unassign: vi.fn(),
}));

const assignmentService = await import('../../../../src/services/assignments/assignmentService.js');
const controller = await import('../../../../src/controllers/admin/assignmentController.js');

function mockRes() {
  const res = {};
  res.status = vi.fn(() => res);
  res.json = vi.fn(() => res);
  res.end = vi.fn(() => res);
  return res;
}

describe('admin assignmentController', () => {
  beforeEach(() => vi.clearAllMocks());

  it('put assigns the truck and the driver to the route', async () => {
    const res = mockRes();
    await controller.put(
      { valid: { params: { id: 3 }, body: { truckId: 7, driverId: 12 } }, user: { id: 1 } },
      res,
    );
    expect(assignmentService.assign).toHaveBeenCalledWith(3, 7, 12, 1);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ routeId: 3 }));
  });

  it('remove answers 204', async () => {
    const res = mockRes();
    await controller.remove({ valid: { params: { id: 3 } }, user: { id: 1 } }, res);
    expect(assignmentService.unassign).toHaveBeenCalledWith(3, 1);
    expect(res.status).toHaveBeenCalledWith(204);
  });

  it('passes service errors through', async () => {
    assignmentService.assign.mockRejectedValueOnce({ status: 409 });
    await expect(
      controller.put(
        { valid: { params: { id: 3 }, body: { truckId: 7, driverId: 12 } }, user: { id: 1 } },
        mockRes(),
      ),
    ).rejects.toMatchObject({ status: 409 });
  });
});
