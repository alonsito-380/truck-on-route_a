jest.mock('../services/authStorage', () => ({
  getAccessToken: jest.fn(async () => 'old-access'),
  getRefreshToken: jest.fn(async () => 'refresh-1'),
  saveTokens: jest.fn(async () => {}),
  clearSession: jest.fn(async () => {}),
}));

const storage = require('../services/authStorage');
const { api, setSessionExpiredHandler } = require('../services/api');

const json = (status, body) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => body,
});

const unauthorized = () =>
  json(401, { error: { code: 'UNAUTHENTICATED', message: 'Tu sesión terminó.' } });

describe('api', () => {
  let expired;

  beforeEach(() => {
    jest.clearAllMocks();
    expired = jest.fn();
    setSessionExpiredHandler(expired);
    global.fetch = jest.fn();
  });

  it('sends the Bearer token and returns the JSON body', async () => {
    fetch.mockResolvedValueOnce(json(200, { id: 1 }));
    await expect(api.get('/me')).resolves.toEqual({ id: 1 });
    expect(fetch.mock.calls[0][1].headers.Authorization).toBe('Bearer old-access');
  });

  it('refreshes once after a 401 and retries the request', async () => {
    fetch
      .mockResolvedValueOnce(unauthorized())
      .mockResolvedValueOnce(json(200, { accessToken: 'new', refreshToken: 'refresh-2' }))
      .mockResolvedValueOnce(json(200, { id: 1 }));
    await expect(api.get('/me')).resolves.toEqual({ id: 1 });
    expect(fetch).toHaveBeenCalledTimes(3);
    expect(fetch.mock.calls[1][0]).toMatch(/\/auth\/refresh$/);
    expect(storage.saveTokens).toHaveBeenCalledWith({
      accessToken: 'new',
      refreshToken: 'refresh-2',
    });
    expect(expired).not.toHaveBeenCalled();
  });

  it('closes the session when the retry gets a second 401', async () => {
    fetch
      .mockResolvedValueOnce(unauthorized())
      .mockResolvedValueOnce(json(200, { accessToken: 'new', refreshToken: 'refresh-2' }))
      .mockResolvedValueOnce(unauthorized());
    await expect(api.get('/me')).rejects.toMatchObject({ status: 401, code: 'UNAUTHENTICATED' });
    expect(storage.clearSession).toHaveBeenCalled();
    expect(expired).toHaveBeenCalledTimes(1);
  });

  it('closes the session when the refresh token is rejected', async () => {
    fetch.mockResolvedValueOnce(unauthorized()).mockResolvedValueOnce(unauthorized());
    await expect(api.get('/me')).rejects.toMatchObject({ status: 401 });
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(expired).toHaveBeenCalledTimes(1);
  });

  it('turns API errors into { code, message } in Spanish', async () => {
    fetch.mockResolvedValueOnce(
      json(400, {
        error: { code: 'VALIDATION_ERROR', message: 'Revisa los datos', fields: { email: 'x' } },
      }),
    );
    await expect(api.post('/auth/login', {}, { auth: false })).rejects.toMatchObject({
      status: 400,
      code: 'VALIDATION_ERROR',
      message: 'Revisa los datos',
      fields: { email: 'x' },
    });
  });

  it('reports a network failure with a Spanish message', async () => {
    fetch.mockRejectedValueOnce(new TypeError('Network request failed'));
    await expect(api.get('/me')).rejects.toMatchObject({
      code: 'NETWORK',
      message: 'No hay conexión con el servidor. Revisa tu internet.',
    });
  });
});
