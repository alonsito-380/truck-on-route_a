import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../../../src/config/db.js', () => ({ withTransaction: vi.fn((fn) => fn('conn')) }));
vi.mock('../../../../src/models/userModel.js', () => ({
  listAdmin: vi.fn(),
  findAdminById: vi.fn(),
  insert: vi.fn(async () => 12),
  updateAdminFields: vi.fn(),
}));
vi.mock('../../../../src/models/sessionModel.js', () => ({
  revokeAllForUser: vi.fn(async () => ['s1', 's2']),
}));
vi.mock('../../../../src/services/auth/passwordService.js', () => ({
  hashPassword: vi.fn(async () => 'hash'),
}));
vi.mock('../../../../src/services/audit/auditService.js', () => ({ record: vi.fn() }));
vi.mock('../../../../src/sockets/emitters.js', () => ({ disconnectSession: vi.fn() }));

const userModel = await import('../../../../src/models/userModel.js');
const sessionModel = await import('../../../../src/models/sessionModel.js');
const { record } = await import('../../../../src/services/audit/auditService.js');
const { disconnectSession } = await import('../../../../src/sockets/emitters.js');
const controller = await import('../../../../src/controllers/admin/driverController.js');

function mockRes() {
  const res = {};
  res.status = vi.fn(() => res);
  res.json = vi.fn(() => res);
  return res;
}

const driver = (overrides = {}) => ({
  id: 12,
  role: 'driver',
  status: 'active',
  fullName: 'Juan',
  route: null,
  ...overrides,
});
const admin = { id: 1, role: 'admin' };

describe('admin driverController', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    userModel.findAdminById.mockResolvedValue(driver());
  });

  it('list only asks for drivers and derives Activo/Inactivo from the assignment', async () => {
    userModel.listAdmin.mockResolvedValue({
      items: [driver(), driver({ id: 13, route: { id: 3, name: 'Ruta 3' } })],
      total: 2,
    });
    const res = mockRes();
    await controller.list({ valid: { query: { page: 1, pageSize: 25, role: 'admin' } } }, res);
    expect(userModel.listAdmin).toHaveBeenCalledWith(expect.objectContaining({ role: 'driver' }));
    const body = res.json.mock.calls[0][0];
    expect(body.items.map((d) => d.workStatus)).toEqual(['inactive', 'active']);
    expect(body.total).toBe(2);
  });

  it('create always uses the driver role and audits without personal data', async () => {
    const res = mockRes();
    const body = { fullName: 'Juan', email: 'j@x.mx', password: 'Clave1234', role: 'admin' };
    await controller.create({ valid: { body }, user: admin }, res);
    expect(userModel.insert).toHaveBeenCalledWith(
      expect.objectContaining({ role: 'driver', passwordHash: 'hash' }),
      'conn',
    );
    expect(record.mock.calls[0][1].details).toEqual({ role: 'driver' });
    expect(res.status).toHaveBeenCalledWith(201);
  });

  it('create answers 409 for a used email', async () => {
    userModel.insert.mockRejectedValueOnce({ code: 'ER_DUP_ENTRY' });
    await expect(
      controller.create(
        { valid: { body: { fullName: 'J', email: 'j@x.mx', password: 'x' } }, user: admin },
        mockRes(),
      ),
    ).rejects.toMatchObject({ status: 409, fields: { email: expect.any(String) } });
  });

  it('disabling revokes every session and disconnects them', async () => {
    await controller.update(
      { valid: { params: { id: 12 }, body: { status: 'disabled' } }, user: admin },
      mockRes(),
    );
    expect(sessionModel.revokeAllForUser).toHaveBeenCalledWith(12, 'conn');
    expect(disconnectSession).toHaveBeenCalledWith(12, 's1');
    expect(disconnectSession).toHaveBeenCalledWith(12, 's2');
    expect(record.mock.calls[0][1].action).toBe('user.disable');
  });

  it('a driver with a route cannot be disabled', async () => {
    userModel.findAdminById.mockResolvedValue(driver({ route: { id: 3 } }));
    await expect(
      controller.update(
        { valid: { params: { id: 12 }, body: { status: 'disabled' } }, user: admin },
        mockRes(),
      ),
    ).rejects.toMatchObject({ status: 409 });
  });

  it('editing the name keeps the sessions', async () => {
    await controller.update(
      { valid: { params: { id: 12 }, body: { fullName: 'Juan P.' } }, user: admin },
      mockRes(),
    );
    expect(sessionModel.revokeAllForUser).not.toHaveBeenCalled();
    expect(record.mock.calls[0][1]).toMatchObject({
      action: 'user.update',
      details: { fields: ['fullName'] },
    });
  });

  it('getById answers 404 for a user that is not a driver', async () => {
    userModel.findAdminById.mockResolvedValue(driver({ role: 'citizen' }));
    await expect(
      controller.getById({ valid: { params: { id: 12 } } }, mockRes()),
    ).rejects.toMatchObject({ status: 404 });
  });
});
