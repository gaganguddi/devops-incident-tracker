// All calls to the backend go through this file.
// Locally VITE_API_URL is empty, so requests go to /api and Vite proxies them to Express.
const BASE_URL = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
const TOKEN_KEY = 'incident-tracker.token';

export class ApiError extends Error {
  constructor(message, status, details) {
    super(message);
    this.status = status;
    this.details = details; // field -> message, for validation errors
  }
}

// The login token is kept in localStorage so the user stays logged in after a refresh.
export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

// Called when the server says the session is no longer valid (401). Set by AuthProvider.
let handleUnauthorized = () => {};
export function setUnauthorizedHandler(handler) {
  handleUnauthorized = handler;
}

async function request(path, { method = 'GET', body, params, signal, isAuthRequest = false } = {}) {
  const query = params
    ? new URLSearchParams(
        Object.entries(params).filter(([, value]) => value !== undefined && value !== null && value !== '')
      ).toString()
    : '';
  const url = `${BASE_URL}${path}${query ? `?${query}` : ''}`;

  const token = tokenStore.get();
  const headers = {};
  if (body) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;

  let response;
  try {
    response = await fetch(url, { method, signal, headers, body: body ? JSON.stringify(body) : undefined });
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new ApiError('Cannot reach the server. Check your connection and try again.', 0);
  }

  if (response.status === 204) return null;

  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    // An expired session anywhere logs the user out - except on the login form itself,
    // where 401 just means "wrong password".
    if (response.status === 401 && !isAuthRequest) handleUnauthorized();
    throw new ApiError(
      payload?.error?.message || `Request failed (${response.status})`,
      response.status,
      payload?.error?.details
    );
  }
  return payload;
}

export const authApi = {
  login: (credentials) => request('/api/auth/login', { method: 'POST', body: credentials, isAuthRequest: true }),
  register: (details) => request('/api/auth/register', { method: 'POST', body: details, isAuthRequest: true }),
  me: (signal) => request('/api/auth/me', { signal }),
};

export const userApi = {
  list: (signal) => request('/api/users', { signal }),
};

export const incidentApi = {
  list: (params, signal) => request('/api/incidents', { params, signal }),
  stats: (signal) => request('/api/incidents/stats', { signal }),
  get: (id, signal) => request(`/api/incidents/${id}`, { signal }),
  create: (data) => request('/api/incidents', { method: 'POST', body: data }),
  update: (id, data) => request(`/api/incidents/${id}`, { method: 'PATCH', body: data }),
  remove: (id) => request(`/api/incidents/${id}`, { method: 'DELETE' }),
  activity: (id, signal) => request(`/api/incidents/${id}/activity`, { signal }),
  comment: (id, message) => request(`/api/incidents/${id}/comments`, { method: 'POST', body: { message } }),
};
