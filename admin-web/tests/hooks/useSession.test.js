import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../src/services/api', () => ({
  api: { get: vi.fn(), post: vi.fn() },
  setSessionExpiredHandler: vi.fn(),
}));
vi.mock('../../src/services/socket', () => ({ closeSocket: vi.fn() }));

const { api, setSessionExpiredHandler } = await import('../../src/services/api');
const { closeSocket } = await import('../../src/services/socket');
const { useSession } = await import('../../src/hooks/useSession');
const onExpired = setSessionExpiredHandler.mock.calls[0][0];

const admin = { id: 1, role: 'admin', fullName: 'Admin' };

describe('useSession', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useSession.setState({ user: null, status: 'loading' });
  });

  it('hydrate signs in an admin', async () => {
    api.get.mockResolvedValue(admin);
    await useSession.getState().hydrate();
    expect(useSession.getState()).toMatchObject({ user: admin, status: 'signedIn' });
  });

  it('hydrate leaves other roles and missing sessions signed out', async () => {
    api.get.mockResolvedValue({ id: 2, role: 'citizen' });
    await useSession.getState().hydrate();
    expect(useSession.getState()).toMatchObject({ user: null, status: 'signedOut' });

    api.get.mockRejectedValue(new Error('401'));
    await useSession.getState().hydrate();
    expect(useSession.getState().status).toBe('signedOut');
  });

  it('signIn logs in as the web client', async () => {
    api.post.mockResolvedValue({ user: admin });
    await useSession.getState().signIn('admin@demo.local', 'secret');
    expect(api.post).toHaveBeenCalledWith(
      '/auth/login',
      expect.objectContaining({ email: 'admin@demo.local', password: 'secret', client: 'web' }),
      { auth: false },
    );
    expect(useSession.getState().status).toBe('signedIn');
  });

  it('signOut closes the socket even if the logout request fails', async () => {
    useSession.setState({ user: admin, status: 'signedIn' });
    api.post.mockRejectedValue(new Error('offline'));
    await expect(useSession.getState().signOut()).rejects.toThrow('offline');
    expect(closeSocket).toHaveBeenCalled();
    expect(useSession.getState()).toMatchObject({ user: null, status: 'signedOut' });
  });

  it('an expired session signs out', () => {
    useSession.setState({ user: admin, status: 'signedIn' });
    onExpired();
    expect(closeSocket).toHaveBeenCalled();
    expect(useSession.getState().status).toBe('signedOut');
  });
});
