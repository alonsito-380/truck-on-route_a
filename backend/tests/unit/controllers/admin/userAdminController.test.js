import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../../../src/config/db.js', () => ({
  withTransaction: vi.fn(async (fn) => fn('conn')),
}));
vi.mock('../../../../src/models/userModel.js', () => ({
  listAdmin: vi.fn(),
  findAdminById: vi.fn(),
  insert: vi.fn(),
  updateAdminFields: vi.fn(),
}));
vi.mock('../../../../src/models/sessionModel.js', () => ({
  revokeAllForUser: vi.fn(async () => []),
}));
vi.mock('../../../../src/services/audit/auditService.js', () => ({ record: vi.fn() }));
vi.mock('../../../../src/services/auth/passwordService.js', () => ({
  hashPassword: vi.fn(async () => 'hash'),
}));
vi.mock('../../../../src/sockets/emitters.js', () => ({ disconnectSession: vi.fn() }));

const userModel = await import('../../../../src/models/userModel.js');
const sessionModel = await import('../../../../src/models/sessionModel.js');
const { record } = await import('../../../../src/services/audit/auditService.js');
const { disconnectSession } = await import('../../../../src/sockets/emitters.js');
const controller = await import('../../../../src/controllers/admin/userAdminController.js');

function mockRes() {
  const res = {};
  res.json = vi.fn(() => res);
  res.status = vi.fn(() => res);
  return res;
}

const admin = { id: 1, role: 'admin' };
const citizen = { id: 7, role: 'citizen', status: 'active', fullName: 'Ana', route: null };
const patchReq = (body, id = 7) => ({ user: admin, valid: { params: { id }, body } });

describe('userAdminController', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sessionModel.revokeAllForUser.mockResolvedValue([]);
  });

  it('lists with the filters and the page', async () => {
    userModel.listAdmin.mockResolvedValue({ items: [citizen], total: 1 });
    const res = mockRes();
    const query = { role: 'citizen', status: 'active', q: 'an', page: 1, pageSize: 25 };
    await controller.list({ valid: { query } }, res);
    expect(userModel.listAdmin).toHaveBeenCalledWith(query);
    expect(res.json).toHaveBeenCalledWith({ items: [citizen], page: 1, pageSize: 25, total: 1 });
  });

  it('creates a user with the chosen role and audits it without personal data', async () => {
    userModel.insert.mockResolvedValue(9);
    userModel.findAdminById.mockResolvedValue({ id: 9, role: 'admin' });
    const res = mockRes();
    await controller.create(
      {
        user: admin,
        valid: {
          body: { role: 'admin', fullName: 'Admin', email: 'a@test.local', password: 'Clave1234' },
        },
      },
      res,
    );
    expect(userModel.insert).toHaveBeenCalledWith(
      expect.objectContaining({ role: 'admin', passwordHash: 'hash' }),
      'conn',
    );
    expect(record.mock.calls[0][1]).toMatchObject({
      action: 'user.create',
      details: { role: 'admin' },
    });
    expect(res.status).toHaveBeenCalledWith(201);
  });

  it('answers 409 to a repeated email', async () => {
    userModel.insert.mockRejectedValue(Object.assign(new Error('dup'), { code: 'ER_DUP_ENTRY' }));
    await expect(
      controller.create(
        {
          user: admin,
          valid: { body: { role: 'driver', fullName: 'X', email: 'x@t', password: 'p' } },
        },
        mockRes(),
      ),
    ).rejects.toMatchObject({ status: 409 });
  });

  it('disabling revokes the sessions and tells the devices', async () => {
    userModel.findAdminById.mockResolvedValue(citizen);
    sessionModel.revokeAllForUser.mockResolvedValue(['S1', 'S2']);
    await controller.update(patchReq({ status: 'disabled' }), mockRes());
    expect(sessionModel.revokeAllForUser).toHaveBeenCalledWith(7, 'conn');
    expect(disconnectSession).toHaveBeenCalledWith(7, 'S1');
    expect(disconnectSession).toHaveBeenCalledWith(7, 'S2');
    expect(record.mock.calls[0][1].action).toBe('user.disable');
  });

  it('a role change revokes the sessions and records from/to', async () => {
    userModel.findAdminById.mockResolvedValue(citizen);
    await controller.update(patchReq({ role: 'driver' }), mockRes());
    expect(sessionModel.revokeAllForUser).toHaveBeenCalled();
    expect(record.mock.calls[0][1]).toMatchObject({
      action: 'user.role_change',
      details: { from: 'citizen', to: 'driver' },
    });
  });

  it('a name change keeps the sessions', async () => {
    userModel.findAdminById.mockResolvedValue(citizen);
    await controller.update(patchReq({ fullName: 'Ana María' }), mockRes());
    expect(sessionModel.revokeAllForUser).not.toHaveBeenCalled();
    expect(record.mock.calls[0][1].action).toBe('user.update');
  });

  it('an admin cannot disable themselves', async () => {
    userModel.findAdminById.mockResolvedValue({ ...citizen, id: 1, role: 'admin' });
    await expect(
      controller.update(patchReq({ status: 'disabled' }, 1), mockRes()),
    ).rejects.toMatchObject({
      status: 422,
    });
    expect(userModel.updateAdminFields).not.toHaveBeenCalled();
  });

  it('a driver with a route must be unassigned first', async () => {
    userModel.findAdminById.mockResolvedValue({ ...citizen, role: 'driver', route: { id: 3 } });
    await expect(controller.update(patchReq({ role: 'citizen' }), mockRes())).rejects.toMatchObject(
      {
        status: 409,
      },
    );
  });

  it('answers 404 for deleted accounts', async () => {
    userModel.findAdminById.mockResolvedValue({ ...citizen, status: 'deleted' });
    await expect(controller.update(patchReq({ fullName: 'X' }), mockRes())).rejects.toMatchObject({
      status: 404,
    });
  });
});
