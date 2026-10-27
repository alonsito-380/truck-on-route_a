import * as SecureStore from 'expo-secure-store';

// Tokens live only in the device's secure storage (constitución §2: never AsyncStorage).
const ACCESS_KEY = 'accessToken';
const REFRESH_KEY = 'refreshToken';
// Last known profile, so a driver can open the app without internet (FR-046).
const USER_KEY = 'sessionUser';

export async function saveTokens({ accessToken, refreshToken }) {
  await SecureStore.setItemAsync(ACCESS_KEY, accessToken);
  if (refreshToken) await SecureStore.setItemAsync(REFRESH_KEY, refreshToken);
}

export function getAccessToken() {
  return SecureStore.getItemAsync(ACCESS_KEY);
}

export function getRefreshToken() {
  return SecureStore.getItemAsync(REFRESH_KEY);
}

export async function saveUser(user) {
  await SecureStore.setItemAsync(USER_KEY, JSON.stringify(user));
}

export async function getSavedUser() {
  const raw = await SecureStore.getItemAsync(USER_KEY);
  try {
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export async function clearSession() {
  await Promise.all([
    SecureStore.deleteItemAsync(ACCESS_KEY),
    SecureStore.deleteItemAsync(REFRESH_KEY),
    SecureStore.deleteItemAsync(USER_KEY),
  ]);
}

/** Id of this device's session, read from the access token (claim `sid`), or null. */
export async function getSessionId() {
  const token = await getAccessToken();
  const payload = token?.split('.')[1];
  if (!payload) return null;
  try {
    const json = atob(payload.replace(/-/g, '+').replace(/_/g, '/'));
    return JSON.parse(json).sid ?? null;
  } catch {
    return null;
  }
}
