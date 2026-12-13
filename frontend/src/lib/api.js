import { SERVICE_URLS } from './config';
import { getSession } from './auth';

// Call one of the services from a browser page.
//   const data = await apiFetch('children', '/children');
// It adds the login ticket (JWT) automatically.
export async function apiFetch(service, path, options = {}) {
  const base = SERVICE_URLS[service];
  if (!base) throw new Error(`Unknown service: ${service}`);
  const session = getSession();
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  if (session?.token) headers.Authorization = `Bearer ${session.token}`;
  const res = await fetch(`${base}${path}`, { ...options, headers });
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Error(body?.message || `Request failed (${res.status})`);
  return body;
}
