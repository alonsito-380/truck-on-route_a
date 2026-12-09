import { usePublicConfig } from './usePublicConfig';

// Same defaults as the backend (.env: CITY_NAME, APP_TAGLINE, CITY_BACKGROUND_URL).
export const BRANDING_DEFAULTS = {
  cityName: 'Huauchinango',
  appTagline: 'Una ciudad más limpia',
  cityBackgroundUrl: null,
};

/** City name, slogan (empty = hidden) and background photo, from GET /config/public. */
export function useBranding() {
  const { data } = usePublicConfig();
  if (!data) return BRANDING_DEFAULTS;
  const url = typeof data.cityBackgroundUrl === 'string' ? data.cityBackgroundUrl : '';
  return {
    cityName: data.cityName || BRANDING_DEFAULTS.cityName,
    appTagline:
      typeof data.appTagline === 'string' ? data.appTagline : BRANDING_DEFAULTS.appTagline,
    cityBackgroundUrl: /^https?:\/\//.test(url) ? url : null,
  };
}
