import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../../../src/models/shiftModel.js', () => ({ listByDriver: vi.fn(async () => []) }));
vi.mock('../../../../src/services/drivers/shiftService.js', () => ({
  findDriverOrFail: vi.fn(),
  replaceShifts: vi.fn(async () => ({ shifts: [], warnings: [{ weekday: 1 }] })),
}));

const shiftModel = await import('../../../../src/models/shiftModel.js');
const shiftService = await import('../../../../src/services/drivers/shiftService.js');
const controller = await import('../../../../src/controllers/admin/shiftController.js');

function mockRes() {
  const res = {};
  res.json = vi.fn(() => res);
  return res;
}

describe('admin shiftController', () => {
  beforeEach(() => vi.clearAllMocks());

  it('list checks the driver and returns the week', async () => {
    shiftModel.listByDriver.mockResolvedValue([{ weekday: 1 }]);
    const res = mockRes();
    await controller.list({ valid: { params: { id: 12 } } }, res);
    expect(shiftService.findDriverOrFail).toHaveBeenCalledWith(12);
    expect(res.json).toHaveBeenCalledWith({ shifts: [{ weekday: 1 }], warnings: [] });
  });

  it('list answers 404 for an unknown driver', async () => {
    shiftService.findDriverOrFail.mockRejectedValueOnce({ status: 404 });
    await expect(
      controller.list({ valid: { params: { id: 9 } } }, mockRes()),
    ).rejects.toMatchObject({ status: 404 });
  });

  it('replace returns the saved week with its warnings', async () => {
    const res = mockRes();
    const shifts = [{ routeScheduleId: 4, truckId: 7 }];
    await controller.replace(
      { valid: { params: { id: 12 }, body: { shifts } }, user: { id: 1 } },
      res,
    );
    expect(shiftService.replaceShifts).toHaveBeenCalledWith(12, shifts, 1);
    expect(res.json).toHaveBeenCalledWith({ shifts: [], warnings: [{ weekday: 1 }] });
  });
});
