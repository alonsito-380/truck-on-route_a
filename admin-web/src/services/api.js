// The panel authenticates with httpOnly cookies; JavaScript never sees the tokens.
const BASE_URL = import.meta.env.VITE_API_URL ?? '/api/v1';

export class ApiError extends Error {
  constructor(status, code, message, fields) {
    super(message);
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

let onSessionExpired = () => {};

export function setSessionExpiredHandler(handler) {
  onSessionExpired = handler;
}

const networkError = () =>
  new ApiError(0, 'NETWORK', 'No hay conexión con el servidor. Revisa tu internet.');

let refreshing = null;

/** One refresh at a time, even if several requests get a 401 together. */
export function refreshSession() {
  refreshing ??= fetch(`${BASE_URL}/auth/refresh`, { method: 'POST', credentials: 'include' })
    .then((response) => response.ok)
    .catch(() => {
      throw networkError();
    })
    .finally(() => {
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

/** JSON request. A 401 triggers one refresh and one retry; a second 401 ends the session. */
export async function apiRequest(path, { method = 'GET', body, retry = true, auth = true } = {}) {
  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  let response;
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      method,
      headers,
      credentials: 'include',
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw networkError();
  }

  if (response.status === 401 && auth) {
    if (retry && (await refreshSession())) {
      return apiRequest(path, { method, body, auth, retry: false });
    }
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
