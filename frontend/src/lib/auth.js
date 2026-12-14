// Small helpers that remember who is logged in (browser only).
// auth-service (Shahd) will return a JWT; we keep it here and send it with every request.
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

// Saves the login in the browser AND in an HTTP-only cookie (app/api/session) so server-rendered
// pages can see it too. Await it before moving to another page, so the cookie is there.
export async function setSession({ token, userId, userRole, userName }) {
  localStorage.setItem('token', token || '');
  localStorage.setItem('userId', userId);
  localStorage.setItem('userRole', userRole);
  localStorage.setItem('userName', userName || '');
  window.dispatchEvent(new Event('auth-change'));
  await fetch('/api/session', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token }),
  }).catch(() => {}); // browser pages still work without the cookie
}

export async function clearSession() {
  KEYS.forEach((k) => localStorage.removeItem(k));
  window.dispatchEvent(new Event('auth-change'));
  await fetch('/api/session', { method: 'DELETE' }).catch(() => {});
}
