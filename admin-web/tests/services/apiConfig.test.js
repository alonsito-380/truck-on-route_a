import { describe, expect, it } from 'vitest';
import { apiBaseUrl, socketUrl } from '../../src/services/apiConfig';

describe('apiConfig', () => {
  it('keeps the same origin by default', () => {
    expect(apiBaseUrl(undefined)).toBe('/api/v1');
    expect(apiBaseUrl('/api/v1/')).toBe('/api/v1');
    expect(socketUrl(undefined)).toBe('/');
  });

  it('uses the backend domain from VITE_API_URL in production', () => {
    expect(apiBaseUrl('https://backend.up.railway.app/api/v1')).toBe(
      'https://backend.up.railway.app/api/v1',
    );
    expect(apiBaseUrl('https://backend.up.railway.app/')).toBe(
      'https://backend.up.railway.app/api/v1',
    );
    expect(socketUrl('https://backend.up.railway.app/api/v1')).toBe(
      'https://backend.up.railway.app',
    );
  });
});
