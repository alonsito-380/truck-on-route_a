import * as Device from 'expo-device';
import { Platform } from 'react-native';
import { create } from 'zustand';
import { api, setSessionExpiredHandler } from '../services/api';
import {
  clearSession,
  getAccessToken,
  getSavedUser,
  saveTokens,
  saveUser,
} from '../services/authStorage';
import { useThemePreference } from './useThemePreference';

function deviceLabel() {
  const system = Platform.OS === 'ios' ? 'iPhone' : 'Android';
  return [system, Device.modelName].filter(Boolean).join(' · ').slice(0, 120);
}

function applyUserPreferences(user) {
  // Citizens and drivers choose Claro/Oscuro/Sistema; the admin notice follows the system.
  const theme = user?.role === 'admin' ? 'system' : user?.preferences?.theme;
  useThemePreference.getState().setPreference(theme ?? 'system');
}

/**
 * status: 'loading' while reading the saved session, then 'signedIn' or 'signedOut'.
 * The session lasts until the user closes it (FR-005).
 */
export const useSessionStore = create((set) => ({
  user: null,
  status: 'loading',
  // Why the last session ended when the user did not close it (shown on the login screen).
  signedOutReason: null,

  /** The login shows the reason once: after reading it, it is forgotten. */
  clearSignedOutReason() {
    set({ signedOutReason: null });
  },

  async hydrate() {
    // If the secure storage fails, start signed out instead of keeping the splash screen up.
    const token = await getAccessToken().catch(() => null);
    if (!token) return set({ user: null, status: 'signedOut' });
    try {
      const user = await api.get('/me');
      await saveUser(user);
      applyUserPreferences(user);
      return set({ user, status: 'signedIn' });
    } catch (error) {
      // Without internet, keep the last known profile (the driver works offline, FR-046).
      const saved = error.code === 'NETWORK' ? await getSavedUser() : null;
      if (saved) {
        applyUserPreferences(saved);
        return set({ user: saved, status: 'signedIn' });
      }
      await clearSession().catch(() => {});
      return set({ user: null, status: 'signedOut' });
    }
  },

  async signIn(email, password) {
    const result = await api.post(
      '/auth/login',
      { email, password, client: 'mobile', deviceLabel: deviceLabel() },
      { auth: false },
    );
    await saveTokens(result);
    await saveUser(result.user);
    applyUserPreferences(result.user);
    set({ user: result.user, status: 'signedIn', signedOutReason: null });
    return result.user;
  },

  /** Citizen sign-up (FR-001/002); the account starts signed in, like after a login. */
  async register(data) {
    const result = await api.post(
      '/auth/register',
      { ...data, privacyAccepted: true, deviceLabel: deviceLabel() },
      { auth: false },
    );
    await saveTokens(result);
    await saveUser(result.user);
    applyUserPreferences(result.user);
    set({ user: result.user, status: 'signedIn' });
    return result.user;
  },

  setUser(user) {
    saveUser(user).catch(() => {});
    set({ user });
  },

  async signOut() {
    try {
      await api.post('/auth/logout', undefined, { retry: false });
    } catch {
      // Close the local session even if the server cannot be reached.
    }
    await clearSession();
    applyUserPreferences(null);
    set({ user: null, status: 'signedOut' });
  },

  /** Local sign-out when the server says the session is over. */
  async expire(reason = null) {
    await clearSession();
    applyUserPreferences(null);
    set({ user: null, status: 'signedOut', signedOutReason: reason });
  },
}));

setSessionExpiredHandler(() => useSessionStore.getState().expire());
