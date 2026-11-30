import { useSyncExternalStore } from 'react';

// Theme of the panel: 'light' | 'dark' | 'system' (default), remembered in this browser.
const STORAGE_KEY = 'tor-theme';
const preferenceListeners = new Set();

const query = () => window.matchMedia('(prefers-color-scheme: dark)');

export function getThemePreference() {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY);
    return value === 'light' || value === 'dark' ? value : 'system';
  } catch {
    return 'system';
  }
}

/** Puts the chosen theme on <html data-theme> (theme.css reads it); 'system' removes it. */
export function applyThemePreference(preference = getThemePreference()) {
  const root = document.documentElement;
  if (preference === 'system') delete root.dataset.theme;
  else root.dataset.theme = preference;
}

export function setThemePreference(preference) {
  try {
    if (preference === 'system') window.localStorage.removeItem(STORAGE_KEY);
    else window.localStorage.setItem(STORAGE_KEY, preference);
  } catch {
    // Private mode without storage: the choice lasts until the page reloads.
  }
  applyThemePreference(preference);
  preferenceListeners.forEach((listener) => listener());
}

function subscribePreference(callback) {
  preferenceListeners.add(callback);
  return () => preferenceListeners.delete(callback);
}

function subscribe(callback) {
  const media = query();
  media.addEventListener('change', callback);
  preferenceListeners.add(callback);
  return () => {
    media.removeEventListener('change', callback);
    preferenceListeners.delete(callback);
  };
}

/** The chosen option ('light' | 'dark' | 'system'), for the theme switch. */
export function useThemePreference() {
  return useSyncExternalStore(subscribePreference, getThemePreference, () => 'system');
}

/** Effective theme, 'light' | 'dark': the chosen one, or the system's with 'system'. */
export function useColorScheme() {
  return useSyncExternalStore(
    subscribe,
    () => {
      const preference = getThemePreference();
      if (preference !== 'system') return preference;
      return query().matches ? 'dark' : 'light';
    },
    () => 'light',
  );
}
