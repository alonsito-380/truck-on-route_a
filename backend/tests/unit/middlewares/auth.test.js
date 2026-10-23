import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../../src/models/sessionModel.js', () => ({ findActiveById: vi.fn() }));

const sessionModel = await import('../../../src/models/sessionModel.js');
const { authenticate } = await import('../../../src/middlewares/authenticate.js');
const { requireRole } = await import('../../../src/middlewares/requireRole.js');
const { signAccess } = await import('../../../src/services/auth/tokenService.js');

function run(middleware, req) {
  return new Promise((resolve) => middleware(req, {}, (error) => resolve(error)));
}

const requestWith = (token) => ({
  get: (name) => (name === 'authorization' && token ? `Bearer ${token}` : undefined),
  cookies: {},
});

describe('authenticate', () => {
  beforeEach(() => vi.resetAllMocks());

  it('rejects a request without token with 401', async () => {
    const error = await run(authenticate, requestWith(null));
    expect(error.status).toBe(401);
    expect(error.code).toBe('UNAUTHENTICATED');
  });

  it('rejects a token whose session was revoked with 401', async () => {
    sessionModel.findActiveById.mockResolvedValue(null);
    const token = signAccess({ sub: 5, role: 'citizen', sid: 'S1' });
    const error = await run(authenticate, requestWith(token));
    expect(error.status).toBe(401);
    expect(sessionModel.findActiveById).toHaveBeenCalledWith('S1');
  });

  it('rejects a token signed for another user than the session owner', async () => {
    sessionModel.findActiveById.mockResolvedValue({ id: 'S1', userId: 9, userRole: 'citizen' });
    const token = signAccess({ sub: 5, role: 'citizen', sid: 'S1' });
    const error = await run(authenticate, requestWith(token));
    expect(error.status).toBe(401);
  });

  it('accepts the access_token cookie and sets req.user from the session', async () => {
    sessionModel.findActiveById.mockResolvedValue({ id: 'S2', userId: 7, userRole: 'admin' });
    const req = {
      get: () => undefined,
      cookies: { access_token: signAccess({ sub: 7, role: 'admin', sid: 'S2' }) },
    };
    const error = await run(authenticate, req);
    expect(error).toBeUndefined();
    expect(req.user).toEqual({ id: 7, role: 'admin', sessionId: 'S2' });
  });
});

describe('requireRole', () => {
  it('lets allowed roles through', async () => {
    const error = await run(requireRole('citizen', 'admin'), { user: { role: 'admin' } });
    expect(error).toBeUndefined();
  });

  it('answers 403 to other roles', async () => {
    const error = await run(requireRole('admin'), { user: { role: 'driver' } });
    expect(error.status).toBe(403);
    expect(error.code).toBe('FORBIDDEN');
  });
});
