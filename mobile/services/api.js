import { clearSession, getAccessToken, getRefreshToken, saveTokens } from './authStorage';

export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3000';
const BASE_URL = `${API_URL}/api/v1`;

export class ApiError extends Error {
  constructor(status, code, message, fields) {
    super(message);
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

let onSessionExpired = () => {};

/** The session store registers what to do when the session can no longer be refreshed. */
export function setSessionExpiredHandler(handler) {
  onSessionExpired = handler;
}

const networkError = () =>
  new ApiError(0, 'NETWORK', 'No hay conexión con el servidor. Revisa tu internet.');

let refreshing = null;

/** Rotates the tokens once, even if several requests get a 401 at the same time. */
export function refreshTokens() {
  refreshing ??= (async () => {
    const refreshToken = await getRefreshToken();
    if (!refreshToken) return false;
    try {
      const response = await fetch(`${BASE_URL}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ refreshToken }),
      });
      if (!response.ok) return false;
      await saveTokens(await response.json());
      return true;
    } catch {
      throw networkError();
    }
  })().finally(() => {
    refreshing = null;
  });
  return refreshing;
}

async function toApiError(response) {
  try {
    const { error } = await response.json();
    return new ApiError(response.status, error.code, error.message, error.fields);
  } catch {
    return new ApiError(response.status, 'INTERNAL', 'Ocurrió un error. Intenta de nuevo.');
  }
}

/**
 * JSON request to the API. On a 401 it refreshes the tokens once and retries; if the retry
 * also gets a 401, the local session is closed.
 */
export async function apiRequest(path, { method = 'GET', body, auth = true, retry = true } = {}) {
  const headers = { Accept: 'application/json' };
  // FormData (photo upload) sets its own multipart Content-Type with the boundary.
  const isForm = typeof FormData !== 'undefined' && body instanceof FormData;
  if (body !== undefined && !isForm) headers['Content-Type'] = 'application/json';
  if (auth) {
    const token = await getAccessToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }

  let response;
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      method,
      headers,
      body: body === undefined || isForm ? body : JSON.stringify(body),
    });
  } catch {
    throw networkError();
  }

  if (response.status === 401 && auth) {
    if (retry && (await refreshTokens())) {
      return apiRequest(path, { method, body, auth, retry: false });
    }
    await clearSession();
    onSessionExpired();
    throw await toApiError(response);
  }
  if (!response.ok) throw await toApiError(response);
  if (response.status === 204) return null;
  return response.json();
}

export const api = {
  get: (path, options) => apiRequest(path, { ...options, method: 'GET' }),
  post: (path, body, options) => apiRequest(path, { ...options, method: 'POST', body }),
  patch: (path, body, options) => apiRequest(path, { ...options, method: 'PATCH', body }),
  put: (path, body, options) => apiRequest(path, { ...options, method: 'PUT', body }),
  delete: (path, options) => apiRequest(path, { ...options, method: 'DELETE' }),
};
