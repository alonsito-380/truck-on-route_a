import * as SecureStore from 'expo-secure-store';
import {
  clearSession,
  getAccessToken,
  getRefreshToken,
  getSavedUser,
  getSessionId,
  saveTokens,
  saveUser,
} from '../services/authStorage';

jest.mock('expo-secure-store', () => {
  const store = new Map();
  return {
    setItemAsync: jest.fn(async (key, value) => store.set(key, value)),
    getItemAsync: jest.fn(async (key) => store.get(key) ?? null),
    deleteItemAsync: jest.fn(async (key) => store.delete(key)),
  };
});

const tokenWith = (payload) =>
  `h.${btoa(JSON.stringify(payload)).replace(/\+/g, '-').replace(/\//g, '_')}.s`;

describe('authStorage', () => {
  beforeEach(clearSession);

  it('keeps the tokens in secure storage', async () => {
    await saveTokens({ accessToken: 'A', refreshToken: 'R' });
    expect(await getAccessToken()).toBe('A');
    expect(await getRefreshToken()).toBe('R');

    await saveTokens({ accessToken: 'A2' });
    expect(await getAccessToken()).toBe('A2');
    expect(await getRefreshToken()).toBe('R');
    expect(SecureStore.setItemAsync).toHaveBeenCalledWith('accessToken', 'A2');
  });

  it('saves the last known profile and ignores broken data', async () => {
    expect(await getSavedUser()).toBeNull();
    await saveUser({ id: 5, role: 'driver' });
    expect(await getSavedUser()).toEqual({ id: 5, role: 'driver' });

    await SecureStore.setItemAsync('sessionUser', '{broken');
    expect(await getSavedUser()).toBeNull();
  });

  it('clearSession removes everything', async () => {
    await saveTokens({ accessToken: 'A', refreshToken: 'R' });
    await saveUser({ id: 1 });
    await clearSession();
    expect(await getAccessToken()).toBeNull();
    expect(await getRefreshToken()).toBeNull();
    expect(await getSavedUser()).toBeNull();
  });

  it('reads the session id from the access token', async () => {
    expect(await getSessionId()).toBeNull();

    await saveTokens({ accessToken: tokenWith({ sub: 1, sid: 'abc-123' }) });
    expect(await getSessionId()).toBe('abc-123');

    await saveTokens({ accessToken: tokenWith({ sub: 1 }) });
    expect(await getSessionId()).toBeNull();

    await saveTokens({ accessToken: 'h.%%%.s' });
    expect(await getSessionId()).toBeNull();
  });
});
