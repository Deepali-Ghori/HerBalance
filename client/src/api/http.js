const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

let onUnauthorizedHandler = null;

export const setUnauthorizedHandler = (handler) => {
  onUnauthorizedHandler = typeof handler === 'function' ? handler : null;
};

export const getToken = () => localStorage.getItem('hb_token');

export const setToken = (token) => {
  if (token) localStorage.setItem('hb_token', token);
  else localStorage.removeItem('hb_token');
};

export async function apiRequest(path, { method = 'GET', body, token } = {}) {
  const headers = {};
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const authToken = token ?? getToken();
  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { message: text || 'Unexpected response' };
  }

  if (!res.ok) {
    if (res.status === 401 && !token) {
      setToken(null);
      if (onUnauthorizedHandler) {
        onUnauthorizedHandler();
      }
    }
    throw new Error(data?.message || `Request failed (${res.status})`);
  }

  return data;
}