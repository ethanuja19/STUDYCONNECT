import { RUNTIME_API_URL } from './runtime-config.js';

const TOKEN_KEY = 'sc_token';
const USER_KEY = 'sc_user';

const defaultHost = window.location.hostname === '127.0.0.1' ? '127.0.0.1' : 'localhost';
export const API_BASE_URL = (
  RUNTIME_API_URL ||
  window.STUDYCONNECT_API_URL ||
  window.SKILLCONNECT_API_URL ||
  `http://${defaultHost}:5000`
).replace(/\/$/, '');

export function resolveAssetUrl(url) {
  if (!url) return '/images/course-default.svg';
  if (url.startsWith('/uploads/')) return `${API_BASE_URL}${url}`;
  return url;
}

export function getToken() {
  return localStorage.getItem(TOKEN_KEY) || '';
}

export function getStoredUser() {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function setAuthSession(token, user) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  if (user) localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearAuthSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

export async function apiRequest(path, options = {}) {
  const token = getToken();
  const headers = new Headers(options.headers || {});

  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const isFormData = options.body instanceof FormData;
  if (!isFormData && options.body && typeof options.body === 'object' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const fetchOptions = {
    method: options.method || 'GET',
    headers,
    body:
      !isFormData && options.body && typeof options.body === 'object'
        ? JSON.stringify(options.body)
        : options.body,
  };

  const targetUrl = path.startsWith('http') ? path : `${API_BASE_URL}${path}`;
  const response = await fetch(targetUrl, fetchOptions);
  let data = null;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    data = await response.json();
  }

  if (!response.ok) {
    if (response.status === 401 && !options.skipAuthClear) {
      clearAuthSession();
    }
    const err = new Error(data?.error || `Request failed with status ${response.status}`);
    err.status = response.status;
    err.data = data;
    throw err;
  }

  return data;
}
