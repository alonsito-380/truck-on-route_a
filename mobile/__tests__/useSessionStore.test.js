import { useSessionStore } from '../hooks/useSessionStore';
import { useThemePreference } from '../hooks/useThemePreference';
import { api, setSessionExpiredHandler } from '../services/api';
import { clearSession, getAccessToken, getSavedUser, saveTokens } from '../services/authStorage';

jest.mock('expo-device', () => ({ modelName: 'Pixel 8' }));
jest.mock('nativewind', () => ({
  colorScheme: { set: jest.fn() },
  useColorScheme: () => ({ colorScheme: 'light' }),
}));
jest.mock('../services/api', () => ({
  api: { get: jest.fn(), post: jest.fn() },
  setSessionExpiredHandler: jest.fn(),
}));
jest.mock('../services/authStorage', () => ({
  clearSession: jest.fn(async () => {}),
  getAccessToken: jest.fn(),
  getSavedUser: jest.fn(),
  saveTokens: jest.fn(async () => {}),
  saveUser: jest.fn(async () => {}),
}));

const onExpired = setSessionExpiredHandler.mock.calls[0][0];
const citizen = { id: 3, role: 'citizen', preferences: { theme: 'dark' } };
const networkError = () => Object.assign(new Error('offline'), { code: 'NETWORK' });

describe('useSessionStore', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useSessionStore.setState({ user: null, status: 'loading', signedOutReason: null });
  });

  it('hydrate without a token is signed out', async () => {
    getAccessToken.mockResolvedValue(null);
    await useSessionStore.getState().hydrate();
    expect(useSessionStore.getState().status).toBe('signedOut');
    expect(api.get).not.toHaveBeenCalled();
  });

  it('hydrate loads the profile and applies the citizen theme', async () => {
    getAccessToken.mockResolvedValue('T');
    api.get.mockResolvedValue(citizen);
    await useSessionStore.getState().hydrate();
    expect(useSessionStore.getState()).toMatchObject({ user: citizen, status: 'signedIn' });
    expect(useThemePreference.getState().preference).toBe('dark');
  });

  it('hydrate offline keeps the saved profile', async () => {
    getAccessToken.mockResolvedValue('T');
    api.get.mockRejectedValue(networkError());
    getSavedUser.mockResolvedValue({ id: 9, role: 'driver' });
    await useSessionStore.getState().hydrate();
    expect(useSessionStore.getState().status).toBe('signedIn');
    expect(useThemePreference.getState().preference).toBe('system');
  });

  it('hydrate with a rejected session clears it', async () => {
    getAccessToken.mockResolvedValue('T');
    api.get.mockRejectedValue(new Error('401'));
    await useSessionStore.getState().hydrate();
    expect(getSavedUser).not.toHaveBeenCalled();
    expect(clearSession).toHaveBeenCalled();
    expect(useSessionStore.getState().status).toBe('signedOut');
  });

  it('signIn saves the tokens with a device label', async () => {
    api.post.mockResolvedValue({ accessToken: 'A', refreshToken: 'R', user: citizen });
    const user = await useSessionStore.getState().signIn('c@demo.local', 'pw');
    expect(user).toBe(citizen);
    expect(api.post.mock.calls[0][1]).toMatchObject({
      client: 'mobile',
      deviceLabel: expect.stringContaining('Pixel 8'),
    });
    expect(saveTokens).toHaveBeenCalled();
    expect(useSessionStore.getState().status).toBe('signedIn');
  });

  it('register accepts the privacy notice and signs in', async () => {
    api.post.mockResolvedValue({ accessToken: 'A', refreshToken: 'R', user: citizen });
    await useSessionStore.getState().register({ email: 'n@demo.local' });
    expect(api.post).toHaveBeenCalledWith(
      '/auth/register',
      expect.objectContaining({ email: 'n@demo.local', privacyAccepted: true }),
      { auth: false },
    );
    expect(useSessionStore.getState().user).toBe(citizen);
  });

  it('setUser updates the profile', () => {
    useSessionStore.getState().setUser(citizen);
    expect(useSessionStore.getState().user).toBe(citizen);
  });

  it('signOut closes the local session even offline', async () => {
    useSessionStore.setState({ user: citizen, status: 'signedIn' });
    api.post.mockRejectedValue(networkError());
    await useSessionStore.getState().signOut();
    expect(clearSession).toHaveBeenCalled();
    expect(useSessionStore.getState().status).toBe('signedOut');
  });

  it('an expired session signs out with the reason', async () => {
    useSessionStore.setState({ user: citizen, status: 'signedIn' });
    await useSessionStore.getState().expire('Motivo');
    expect(useSessionStore.getState()).toMatchObject({
      status: 'signedOut',
      signedOutReason: 'Motivo',
    });

    useSessionStore.setState({ user: citizen, status: 'signedIn' });
    await onExpired();
    expect(useSessionStore.getState()).toMatchObject({
      status: 'signedOut',
      signedOutReason: null,
    });
  });
});
