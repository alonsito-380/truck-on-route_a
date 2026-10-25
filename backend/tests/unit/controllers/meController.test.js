import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../../src/models/userModel.js', () => ({ findById: vi.fn(), updateFields: vi.fn() }));
vi.mock('../../../src/models/addressModel.js', () => ({ findByUser: vi.fn() }));
vi.mock('../../../src/models/pushTokenModel.js', () => ({ upsert: vi.fn() }));

const userModel = await import('../../../src/models/userModel.js');
const addressModel = await import('../../../src/models/addressModel.js');
const pushTokenModel = await import('../../../src/models/pushTokenModel.js');
const controller = await import('../../../src/controllers/meController.js');

function mockRes() {
  const res = {};
  res.json = vi.fn(() => res);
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
    const res = { status: vi.fn(() => res), end: vi.fn(() => res) };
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
