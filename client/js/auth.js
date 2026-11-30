import { apiRequest, getToken, getStoredUser, setAuthSession, clearAuthSession } from './api.js';

export async function syncCurrentUser() {
  const token = getToken();
  if (!token) return null;

  try {
    const data = await apiRequest('/api/auth/me');
    setAuthSession(token, data.user);
    return data.user;
  } catch {
    clearAuthSession();
    return null;
  }
}

export async function logoutUser() {
  try {
    await apiRequest('/api/auth/logout', { method: 'POST', skipAuthClear: true });
  } catch {
    // Ignore network error on stateless JWT logout
  }
  clearAuthSession();
  window.location.href = '/index.html';
}

export async function requireAuth({ roles = null } = {}) {
  const user = await syncCurrentUser();
  if (!user) {
    const returnTo = encodeURIComponent(window.location.pathname + window.location.search);
    window.location.href = `/pages/login.html?next=${returnTo}`;
    return null;
  }
  if (roles && !roles.includes(user.role)) {
    window.location.href = '/index.html';
    return null;
  }
  return user;
}

export { getStoredUser, setAuthSession, clearAuthSession, getToken };
