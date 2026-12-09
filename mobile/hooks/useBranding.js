import { useQuery } from '@tanstack/react-query';
import { create } from 'zustand';
import { BRANDING_DEFAULTS, brandingFrom } from '../services/branding';
import { getPublicConfig } from '../services/config';

/** Branding saved on the phone from the last run, read while the splash is up. */
export const useCachedBranding = create((set) => ({
  branding: null,
  setBranding: (branding) => set({ branding }),
}));

/** { cityName, appTagline, cityBackgroundUrl } from /config/public (cached copy meanwhile). */
export function useBranding() {
  const cached = useCachedBranding((state) => state.branding);
  const config = useQuery({ queryKey: ['config', 'public'], queryFn: getPublicConfig });
  if (config.data) return brandingFrom(config.data);
  return cached ?? BRANDING_DEFAULTS;
}
