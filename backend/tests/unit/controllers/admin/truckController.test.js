import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../../../src/config/db.js', () => ({ withTransaction: vi.fn((fn) => fn('conn')) }));
vi.mock('../../../../src/models/truckModel.js', () => ({
  list: vi.fn(),
  findAdminById: vi.fn(),
  insert: vi.fn(async () => 7),
  update: vi.fn(),
  retire: vi.fn(),
}));
vi.mock('../../../../src/models/gpsDeviceModel.js', () => ({
  insert: vi.fn(),
  updateKey: vi.fn(async () => true),
  update: vi.fn(async () => true),
}));
vi.mock('../../../../src/models/driverReportModel.js', () => ({
  openCountByTruck: vi.fn(async () => new Map([[7, 2]])),
}));
vi.mock('../../../../src/services/audit/auditService.js', () => ({ record: vi.fn() }));
vi.mock('../../../../src/sockets/emitters.js', () => ({
  emitToAdmins: vi.fn(),
  emitToRoute: vi.fn(),
}));

const truckModel = await import('../../../../src/models/truckModel.js');
const gpsDeviceModel = await import('../../../../src/models/gpsDeviceModel.js');
const { record } = await import('../../../../src/services/audit/auditService.js');
const { emitToAdmins, emitToRoute } = await import('../../../../src/sockets/emitters.js');
const { verifyKey } = await import('../../../../src/services/gps/deviceKeyService.js');
const controller = await import('../../../../src/controllers/admin/truckController.js');

function mockRes() {
  const res = {};
  res.status = vi.fn(() => res);
  res.json = vi.fn(() => res);
  res.end = vi.fn(() => res);
  return res;
}

const truck = (overrides = {}) => ({
  id: 7,
  economicNumber: 'ECO-1',
  status: 'active',
  lastReceivedAt: null,
  route: null,
  ...overrides,
});
const admin = { id: 1, role: 'admin' };

describe('admin truckController', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    truckModel.findAdminById.mockResolvedValue(truck());
  });

  it('list pages the trucks and adds the shown status', async () => {
    truckModel.list.mockResolvedValue([truck(), truck({ id: 8, status: 'maintenance' })]);
    const res = mockRes();
    await controller.list({ valid: { query: { page: 1, pageSize: 1 } } }, res);
    const body = res.json.mock.calls[0][0];
    expect(body).toMatchObject({ page: 1, pageSize: 1, total: 2 });
    expect(body.items).toEqual([
      expect.objectContaining({ id: 7, displayStatus: 'no_signal', openReports: 2 }),
    ]);
  });

  it('create stores only the hash and returns the key once', async () => {
    const res = mockRes();
    const body = { economicNumber: 'ECO-1', plates: 'A-1', status: 'active', deviceUid: 'G-1' };
    await controller.create({ valid: { body }, user: admin }, res);
    expect(res.status).toHaveBeenCalledWith(201);
    const { deviceKey } = res.json.mock.calls[0][0];
    const { keyHash } = gpsDeviceModel.insert.mock.calls[0][1];
    expect(keyHash).not.toBe(deviceKey);
    expect(verifyKey(deviceKey, keyHash)).toBe(true);
    expect(record).toHaveBeenCalledWith(
      'conn',
      expect.objectContaining({ action: 'truck.create' }),
    );
  });

  it('create turns a duplicated plate into 409 with the field', async () => {
    truckModel.insert.mockRejectedValueOnce({
      code: 'ER_DUP_ENTRY',
      sqlMessage: "Duplicate entry for key 'trucks.uq_trucks_plates'",
    });
    const body = { economicNumber: 'ECO-1', plates: 'A-1', status: 'active', deviceUid: 'G-1' };
    await expect(
      controller.create({ valid: { body }, user: admin }, mockRes()),
    ).rejects.toMatchObject({ status: 409, fields: { plates: expect.any(String) } });
  });

  it('update emits truck:status when the status changes', async () => {
    truckModel.findAdminById
      .mockResolvedValueOnce(truck({ route: { id: 3 } }))
      .mockResolvedValueOnce(truck({ status: 'out_of_service', route: { id: 3 } }));
    await controller.update(
      { valid: { params: { id: 7 }, body: { status: 'out_of_service' } }, user: admin },
      mockRes(),
    );
    const payload = { truckId: 7, displayStatus: 'out_of_service', lastReceivedAt: null };
    expect(emitToAdmins).toHaveBeenCalledWith('truck:status', payload);
    expect(emitToRoute).toHaveBeenCalledWith(3, 'truck:status', payload);
  });

  it('update does not emit when the status stays the same', async () => {
    await controller.update(
      { valid: { params: { id: 7 }, body: { plates: 'B-2' } }, user: admin },
      mockRes(),
    );
    expect(emitToAdmins).not.toHaveBeenCalled();
  });

  it('retire refuses an assigned truck and answers 204 otherwise', async () => {
    truckModel.findAdminById.mockResolvedValueOnce(truck({ route: { id: 3 } }));
    const req = { valid: { params: { id: 7 } }, user: admin };
    await expect(controller.retire(req, mockRes())).rejects.toMatchObject({ status: 409 });
    const res = mockRes();
    await controller.retire(req, res);
    expect(truckModel.retire).toHaveBeenCalledWith('conn', 7);
    expect(res.status).toHaveBeenCalledWith(204);
  });

  it('getById answers 404 for a retired truck', async () => {
    truckModel.findAdminById.mockResolvedValue(truck({ status: 'retired' }));
    await expect(
      controller.getById({ valid: { params: { id: 7 } } }, mockRes()),
    ).rejects.toMatchObject({ status: 404 });
  });

  it('rotateKey returns a new key and audits it', async () => {
    const res = mockRes();
    await controller.rotateKey({ valid: { params: { id: 7 } }, user: admin }, res);
    const { deviceKey } = res.json.mock.calls[0][0];
    expect(verifyKey(deviceKey, gpsDeviceModel.updateKey.mock.calls[0][2])).toBe(true);
    expect(record).toHaveBeenCalledWith(
      'conn',
      expect.objectContaining({ action: 'device.rotate_key' }),
    );
  });

  it('updateDevice answers 404 when the truck has no device', async () => {
    gpsDeviceModel.update.mockResolvedValueOnce(false);
    await expect(
      controller.updateDevice(
        { valid: { params: { id: 7 }, body: { isEnabled: false } }, user: admin },
        mockRes(),
      ),
    ).rejects.toMatchObject({ status: 404 });
  });
});
