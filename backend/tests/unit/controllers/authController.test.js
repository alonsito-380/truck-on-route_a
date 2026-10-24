import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../../src/models/userModel.js', () => ({ findByEmail: vi.fn() }));
vi.mock('../../../src/models/sessionModel.js', () => ({ revoke: vi.fn() }));
vi.mock('../../../src/models/addressModel.js', () => ({ findByUser: vi.fn() }));
vi.mock('../../../src/services/auth/passwordService.js', () => ({ verifyPassword: vi.fn() }));
vi.mock('../../../src/services/auth/sessionService.js', () => ({
  openSession: vi.fn(),
  refreshSession: vi.fn(),
}));
vi.mock('../../../src/sockets/emitters.js', () => ({ disconnectSession: vi.fn() }));

const userModel = await import('../../../src/models/userModel.js');
const sessionModel = await import('../../../src/models/sessionModel.js');
const addressModel = await import('../../../src/models/addressModel.js');
const { verifyPassword } = await import('../../../src/services/auth/passwordService.js');
const { openSession, refreshSession } =
  await import('../../../src/services/auth/sessionService.js');
const { disconnectSession } = await import('../../../src/sockets/emitters.js');
const controller = await import('../../../src/controllers/authController.js');

function mockRes() {
  const res = { cookies: {}, cleared: [] };
  res.status = vi.fn(() => res);
  res.json = vi.fn(() => res);
  res.end = vi.fn(() => res);
  res.cookie = vi.fn((name, value) => {
    res.cookies[name] = value;
  });
  res.clearCookie = vi.fn((name) => res.cleared.push(name));
  return res;
}

const user = (overrides = {}) => ({
  id: 1,
  role: 'citizen',
  status: 'active',
  email: 'a@b.mx',
  passwordHash: 'hash',
  ...overrides,
});

const loginReq = (body) => ({
  valid: {
    body: { email: 'a@b.mx', password: 'Clave1234', client: 'mobile', deviceLabel: 'x', ...body },
  },
});

const tokens = { sessionId: 'S1', accessToken: 'AT', refreshToken: 'RT' };

describe('authController.login', () => {
  beforeEach(() => vi.resetAllMocks());

  it('returns the tokens in the body for the mobile app', async () => {
    userModel.findByEmail.mockResolvedValue(user());
    verifyPassword.mockResolvedValue(true);
    openSession.mockResolvedValue(tokens);
    const res = mockRes();
    await controller.login(loginReq(), res);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ accessToken: 'AT', refreshToken: 'RT' }),
    );
    expect(res.cookie).not.toHaveBeenCalled();
  });

  it("includes the citizen's home address, like GET /me", async () => {
    const address = {
      addressText: 'Calle Demo 120',
      location: null,
      colonia: { id: 7, name: 'La Loma' },
    };
    userModel.findByEmail.mockResolvedValue(user());
    verifyPassword.mockResolvedValue(true);
    openSession.mockResolvedValue(tokens);
    addressModel.findByUser.mockResolvedValue(address);
    const res = mockRes();
    await controller.login(loginReq(), res);
    expect(addressModel.findByUser).toHaveBeenCalledWith(1);
    expect(res.json.mock.calls[0][0].user.address).toEqual(address);
  });

  it('does not look up an address for drivers', async () => {
    userModel.findByEmail.mockResolvedValue(user({ role: 'driver' }));
    verifyPassword.mockResolvedValue(true);
    openSession.mockResolvedValue(tokens);
    const res = mockRes();
    await controller.login(loginReq(), res);
    expect(addressModel.findByUser).not.toHaveBeenCalled();
    expect(res.json.mock.calls[0][0].user.address).toBeNull();
  });

  it('answers 401 for a wrong password or a disabled account', async () => {
    userModel.findByEmail.mockResolvedValue(user());
    verifyPassword.mockResolvedValue(false);
    await expect(controller.login(loginReq(), mockRes())).rejects.toMatchObject({ status: 401 });

    userModel.findByEmail.mockResolvedValue(user({ status: 'disabled' }));
    verifyPassword.mockResolvedValue(true);
    await expect(controller.login(loginReq(), mockRes())).rejects.toMatchObject({ status: 401 });
    expect(openSession).not.toHaveBeenCalled();
  });

  it('only lets admins log in to the web panel, with cookies', async () => {
    userModel.findByEmail.mockResolvedValue(user({ role: 'driver' }));
    verifyPassword.mockResolvedValue(true);
    await expect(controller.login(loginReq({ client: 'web' }), mockRes())).rejects.toMatchObject({
      status: 403,
    });

    userModel.findByEmail.mockResolvedValue(user({ role: 'admin' }));
    openSession.mockResolvedValue(tokens);
    const res = mockRes();
    await controller.login(loginReq({ client: 'web' }), res);
    expect(res.cookies).toEqual({ access_token: 'AT', refresh_token: 'RT' });
    expect(res.json.mock.calls[0][0].accessToken).toBeUndefined();
  });
});

describe('authController.refresh', () => {
  beforeEach(() => vi.resetAllMocks());

  it('rotates the token for the mobile app', async () => {
    refreshSession.mockResolvedValue({
      session: { client: 'mobile' },
      accessToken: 'A2',
      refreshToken: 'R2',
    });
    const res = mockRes();
    await controller.refresh({ valid: { body: { refreshToken: 'R1' } }, cookies: {} }, res);
    expect(refreshSession).toHaveBeenCalledWith('R1');
    expect(res.json).toHaveBeenCalledWith({ accessToken: 'A2', refreshToken: 'R2' });
  });

  it('reads the cookie for the web panel and answers 401 when invalid', async () => {
    refreshSession.mockResolvedValue(null);
    const res = mockRes();
    const req = { valid: { body: {} }, cookies: { refresh_token: 'RC' } };
    await expect(controller.refresh(req, res)).rejects.toMatchObject({ status: 401 });
    expect(refreshSession).toHaveBeenCalledWith('RC');
    expect(res.cleared).toContain('refresh_token');
  });
});

describe('authController.logout', () => {
  it('revokes the current session and disconnects its sockets', async () => {
    const res = mockRes();
    await controller.logout({ user: { id: 3, sessionId: 'S9' } }, res);
    expect(sessionModel.revoke).toHaveBeenCalledWith('S9');
    expect(disconnectSession).toHaveBeenCalledWith(3, 'S9');
    expect(res.status).toHaveBeenCalledWith(204);
  });
});
