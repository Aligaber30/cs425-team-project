// Small helpers that remember who is logged in (browser only).
// auth-service (Member 1) will return a JWT; we keep it here and send it with every request.
const KEYS = ['token', 'userId', 'userRole', 'userName'];

export function getSession() {
  if (typeof window === 'undefined') return null;
  const userRole = localStorage.getItem('userRole');
  const userId = localStorage.getItem('userId');
  if (!userRole || !userId) return null;
  return {
    token: localStorage.getItem('token'),
    userId,
    userRole,
    userName: localStorage.getItem('userName') || '',
  };
}

export function setSession({ token, userId, userRole, userName }) {
  localStorage.setItem('token', token || '');
  localStorage.setItem('userId', userId);
  localStorage.setItem('userRole', userRole);
  localStorage.setItem('userName', userName || '');
  window.dispatchEvent(new Event('auth-change'));
}

export function clearSession() {
  KEYS.forEach((k) => localStorage.removeItem(k));
  window.dispatchEvent(new Event('auth-change'));
}
