import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../../src/models/userModel.js', () => ({ findById: vi.fn(), updateFields: vi.fn() }));
vi.mock('../../../src/models/addressModel.js', () => ({ findByUser: vi.fn() }));
vi.mock('../../../src/models/pushTokenModel.js', () => ({ upsert: vi.fn() }));
vi.mock('../../../src/models/sessionModel.js', () => ({
  listForUser: vi.fn(),
  revokeForUser: vi.fn(),
}));
vi.mock('../../../src/services/account/profileService.js', () => ({
  updateProfile: vi.fn(),
  changePassword: vi.fn(),
  setPhoto: vi.fn(),
  readPhoto: vi.fn(),
  setAddress: vi.fn(),
}));
vi.mock('../../../src/services/account/accountDeletionService.js', () => ({
  deleteAccount: vi.fn(),
}));
vi.mock('../../../src/sockets/emitters.js', () => ({ disconnectSession: vi.fn() }));

const userModel = await import('../../../src/models/userModel.js');
const addressModel = await import('../../../src/models/addressModel.js');
const pushTokenModel = await import('../../../src/models/pushTokenModel.js');
const sessionModel = await import('../../../src/models/sessionModel.js');
const profileService = await import('../../../src/services/account/profileService.js');
const { deleteAccount } = await import('../../../src/services/account/accountDeletionService.js');
const { disconnectSession } = await import('../../../src/sockets/emitters.js');
const controller = await import('../../../src/controllers/meController.js');

function mockRes() {
  const res = {};
  res.json = vi.fn(() => res);
  res.status = vi.fn(() => res);
  res.end = vi.fn(() => res);
  res.set = vi.fn(() => res);
  res.type = vi.fn(() => res);
  res.send = vi.fn(() => res);
  return res;
}

const baseUser = {
  id: 4,
  role: 'citizen',
  fullName: 'Ana',
  phone: '5512345678',
  email: 'ana@test.local',
  passwordHash: 'secret-hash',
  photoPath: null,
  notificationsEnabled: true,
  remindersEnabled: true,
  theme: 'system',
};

describe('meController.getMe', () => {
  beforeEach(() => vi.resetAllMocks());

  it('returns the citizen profile with address and without the password hash', async () => {
    userModel.findById.mockResolvedValue(baseUser);
    addressModel.findByUser.mockResolvedValue({ addressText: 'Calle 1', colonia: null });
    const res = mockRes();
    await controller.getMe({ user: { id: 4 } }, res);
    const body = res.json.mock.calls[0][0];
    expect(body).toMatchObject({ id: 4, role: 'citizen', preferences: { theme: 'system' } });
    expect(body.address).toEqual({ addressText: 'Calle 1', colonia: null });
    expect(body.passwordHash).toBeUndefined();
  });

  it('does not look up an address for drivers', async () => {
    userModel.findById.mockResolvedValue({ ...baseUser, role: 'driver' });
    const res = mockRes();
    await controller.getMe({ user: { id: 4 } }, res);
    expect(addressModel.findByUser).not.toHaveBeenCalled();
    expect(res.json.mock.calls[0][0].address).toBeNull();
  });

  it('answers 404 when the account no longer exists', async () => {
    userModel.findById.mockResolvedValue(null);
    await expect(controller.getMe({ user: { id: 4 } }, mockRes())).rejects.toMatchObject({
      status: 404,
    });
  });
});

describe('meController.updatePreferences', () => {
  beforeEach(() => vi.resetAllMocks());

  it('saves only the sent preferences and returns the updated profile', async () => {
    userModel.findById.mockResolvedValue({ ...baseUser, role: 'driver', remindersEnabled: false });
    const res = mockRes();
    await controller.updatePreferences(
      { user: { id: 4 }, valid: { body: { remindersEnabled: false } } },
      res,
    );
    expect(userModel.updateFields).toHaveBeenCalledWith(4, { remindersEnabled: false });
    expect(res.json.mock.calls[0][0].preferences.remindersEnabled).toBe(false);
    expect(addressModel.findByUser).not.toHaveBeenCalled();
  });

  it('includes the address for citizens', async () => {
    userModel.findById.mockResolvedValue({ ...baseUser, theme: 'dark' });
    addressModel.findByUser.mockResolvedValue(null);
    const res = mockRes();
    await controller.updatePreferences(
      { user: { id: 4 }, valid: { body: { theme: 'dark' } } },
      res,
    );
    expect(res.json.mock.calls[0][0]).toMatchObject({
      preferences: { theme: 'dark' },
      address: null,
    });
  });
});

describe('meController.registerPushToken', () => {
  it('ties the token to the current session and answers 204', async () => {
    const res = mockRes();
    await controller.registerPushToken(
      {
        user: { id: 4, sessionId: 'S1' },
        valid: { body: { expoPushToken: 'ExponentPushToken[abc]' } },
      },
      res,
    );
    expect(pushTokenModel.upsert).toHaveBeenCalledWith(4, 'S1', 'ExponentPushToken[abc]');
    expect(res.status).toHaveBeenCalledWith(204);
  });
});

describe('meController account actions', () => {
  beforeEach(() => vi.resetAllMocks());

  it('updateProfile saves the fields and returns the profile', async () => {
    userModel.findById.mockResolvedValue({ ...baseUser, fullName: 'Ana López' });
    addressModel.findByUser.mockResolvedValue(null);
    const res = mockRes();
    await controller.updateProfile(
      { user: { id: 4 }, valid: { body: { fullName: 'Ana López' } } },
      res,
    );
    expect(profileService.updateProfile).toHaveBeenCalledWith(4, { fullName: 'Ana López' });
    expect(res.json.mock.calls[0][0].fullName).toBe('Ana López');
  });

  it('changePassword checks the current one in the service and answers 204', async () => {
    const res = mockRes();
    await controller.changePassword(
      {
        user: { id: 4 },
        valid: { body: { currentPassword: 'Vieja123', newPassword: 'Nueva123' } },
      },
      res,
    );
    expect(profileService.changePassword).toHaveBeenCalledWith(4, 'Vieja123', 'Nueva123');
    expect(res.status).toHaveBeenCalledWith(204);
  });

  it('changePassword lets the 422 of a wrong password through', async () => {
    profileService.changePassword.mockRejectedValue(Object.assign(new Error('x'), { status: 422 }));
    await expect(
      controller.changePassword(
        { user: { id: 4 }, valid: { body: { currentPassword: 'x', newPassword: 'Nueva123' } } },
        mockRes(),
      ),
    ).rejects.toMatchObject({ status: 422 });
  });

  it('putPhoto stores the uploaded buffer and returns the URL', async () => {
    profileService.setPhoto.mockResolvedValue('/api/v1/me/photo');
    const res = mockRes();
    const buffer = Buffer.from('img');
    await controller.putPhoto({ user: { id: 4 }, file: { buffer } }, res);
    expect(profileService.setPhoto).toHaveBeenCalledWith(4, buffer);
    expect(res.json).toHaveBeenCalledWith({ photoUrl: '/api/v1/me/photo' });
  });

  it('getPhoto sends the WebP without public caching', async () => {
    profileService.readPhoto.mockResolvedValue(Buffer.from('webp'));
    const res = mockRes();
    await controller.getPhoto({ user: { id: 4 } }, res);
    expect(res.type).toHaveBeenCalledWith('image/webp');
    expect(res.set).toHaveBeenCalledWith('Cache-Control', 'private, no-cache');
    expect(res.send).toHaveBeenCalledWith(Buffer.from('webp'));
  });

  it('putAddress returns the saved address with its colonia', async () => {
    const address = { addressText: 'Calle 1', colonia: { id: 2, name: 'Centro' } };
    profileService.setAddress.mockResolvedValue(address);
    const res = mockRes();
    const body = { addressText: 'Calle 1', location: { type: 'Point', coordinates: [-99, 19] } };
    await controller.putAddress({ user: { id: 4 }, valid: { body } }, res);
    expect(profileService.setAddress).toHaveBeenCalledWith(4, body);
    expect(res.json).toHaveBeenCalledWith({ address });
  });

  it('listSessions marks the current one', async () => {
    sessionModel.listForUser.mockResolvedValue([
      { id: 'A', client: 'mobile', deviceLabel: 'Android', createdAt: 1, lastUsedAt: 2 },
      { id: 'B', client: 'web', deviceLabel: 'Chrome', createdAt: 1, lastUsedAt: 2 },
    ]);
    const res = mockRes();
    await controller.listSessions({ user: { id: 4, sessionId: 'B' } }, res);
    expect(res.json.mock.calls[0][0].map((s) => [s.id, s.current])).toEqual([
      ['A', false],
      ['B', true],
    ]);
  });

  it('closeSession revokes it and tells the device', async () => {
    sessionModel.revokeForUser.mockResolvedValue(true);
    const res = mockRes();
    await controller.closeSession({ user: { id: 4 }, valid: { params: { id: 'A' } } }, res);
    expect(sessionModel.revokeForUser).toHaveBeenCalledWith(4, 'A');
    expect(disconnectSession).toHaveBeenCalledWith(4, 'A');
    expect(res.status).toHaveBeenCalledWith(204);
  });

  it('closeSession answers 404 for a session that is not open or not theirs', async () => {
    sessionModel.revokeForUser.mockResolvedValue(false);
    await expect(
      controller.closeSession({ user: { id: 4 }, valid: { params: { id: 'Z' } } }, mockRes()),
    ).rejects.toMatchObject({ status: 404 });
    expect(disconnectSession).not.toHaveBeenCalled();
  });

  it('deleteMe deletes the account with the given password', async () => {
    const res = mockRes();
    await controller.deleteMe({ user: { id: 4 }, valid: { body: { password: 'Clave1234' } } }, res);
    expect(deleteAccount).toHaveBeenCalledWith(4, 'Clave1234');
    expect(res.status).toHaveBeenCalledWith(204);
  });
});
