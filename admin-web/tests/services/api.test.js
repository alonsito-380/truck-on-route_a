import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api, setSessionExpiredHandler } from '../../src/services/api';

const json = (status, body) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => body,
});

const unauthorized = () =>
  json(401, { error: { code: 'UNAUTHENTICATED', message: 'Tu sesión terminó.' } });

describe('admin api', () => {
  let expired;

  beforeEach(() => {
    expired = vi.fn();
    setSessionExpiredHandler(expired);
    globalThis.fetch = vi.fn();
  });

  it('sends cookies with every request', async () => {
    fetch.mockResolvedValueOnce(json(200, { id: 1 }));
    await expect(api.get('/me')).resolves.toEqual({ id: 1 });
    expect(fetch.mock.calls[0][1].credentials).toBe('include');
  });

  it('refreshes once after a 401 and retries the request', async () => {
    fetch
      .mockResolvedValueOnce(unauthorized())
      .mockResolvedValueOnce(json(200, { ok: true }))
      .mockResolvedValueOnce(json(200, { id: 1 }));
    await expect(api.get('/me')).resolves.toEqual({ id: 1 });
    expect(fetch.mock.calls[1][0]).toMatch(/\/auth\/refresh$/);
    expect(expired).not.toHaveBeenCalled();
  });

  it('ends the session when the retry gets a second 401', async () => {
    fetch
      .mockResolvedValueOnce(unauthorized())
      .mockResolvedValueOnce(json(200, { ok: true }))
      .mockResolvedValueOnce(unauthorized());
    await expect(api.get('/me')).rejects.toMatchObject({ status: 401, code: 'UNAUTHENTICATED' });
    expect(expired).toHaveBeenCalledTimes(1);
  });

  it('turns API errors into { code, message } in Spanish', async () => {
    fetch.mockResolvedValueOnce(
      json(409, { error: { code: 'CONFLICT', message: 'Ese número económico ya existe' } }),
    );
    await expect(api.post('/admin/trucks', {})).rejects.toMatchObject({
      status: 409,
      code: 'CONFLICT',
      message: 'Ese número económico ya existe',
    });
  });

  it('reports a network failure with a Spanish message', async () => {
    fetch.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    await expect(api.get('/me')).rejects.toMatchObject({
      code: 'NETWORK',
      message: 'No hay conexión con el servidor. Revisa tu internet.',
    });
  });
});
