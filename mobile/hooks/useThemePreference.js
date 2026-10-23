import { colorScheme, useColorScheme } from 'nativewind';
import { create } from 'zustand';
import tokens from '../theme/tokens';

/** 'light' | 'dark' | 'system'. Citizens choose it in Mi cuenta; drivers follow the system. */
export const useThemePreference = create((set) => ({
  preference: 'system',
  setPreference(preference) {
    colorScheme.set(preference);
    set({ preference });
  },
}));

/** Token colors (hex) for the active theme, for places that cannot use classes (map WebView). */
export function useThemeColors() {
  const { colorScheme: active } = useColorScheme();
  return active === 'dark' ? tokens.dark : tokens.light;
}
