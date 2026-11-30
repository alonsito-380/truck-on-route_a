jest.mock('expo-constants', () => ({ __esModule: true, default: { expoConfig: {} } }));

const { resolveApiUrl } = require('../services/apiUrl');

describe('resolveApiUrl', () => {
  it('uses EXPO_PUBLIC_API_URL when it is set, even in development', () => {
    expect(
      resolveApiUrl({
        envUrl: 'http://10.0.0.5:3000/',
        hostUri: '192.168.1.20:8081',
        isDev: true,
      }),
    ).toBe('http://10.0.0.5:3000');
  });

  it('accepts the https URL of the backend on Railway, with or without /api/v1', () => {
    const hosted = 'https://backend.up.railway.app';
    expect(resolveApiUrl({ envUrl: hosted, hostUri: '192.168.1.20:8081', isDev: true })).toBe(
      hosted,
    );
    expect(resolveApiUrl({ envUrl: `${hosted}/api/v1/`, isDev: false })).toBe(hosted);
  });

  it('takes the IP of the Metro host in development', () => {
    expect(resolveApiUrl({ hostUri: '192.168.1.20:8081', isDev: true })).toBe(
      'http://192.168.1.20:3000',
    );
  });

  it('ignores a tunnel host, which cannot reach the backend port', () => {
    expect(resolveApiUrl({ hostUri: 'abc-anonymous-8081.exp.direct', isDev: true })).toBe(
      'http://localhost:3000',
    );
  });

  it('does not use the Metro host outside development', () => {
    expect(resolveApiUrl({ hostUri: '192.168.1.20:8081', isDev: false })).toBe(
      'http://localhost:3000',
    );
  });

  it('falls back to localhost without a host', () => {
    expect(resolveApiUrl({ isDev: true })).toBe('http://localhost:3000');
  });
});
