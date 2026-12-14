import { cookies } from 'next/headers';
import { SERVICE_URLS } from './config';
import { decodeToken, TOKEN_COOKIE } from './sessionCookie';

// Helpers for SERVER-rendered pages (SSR). Do not import this file in a 'use client' file.
//
//   const session = await getServerSession();            // null when nobody is logged in
//   const rows = await serverFetch('children', '/children');   // calls the service with the user's token
//
// A server page runs on the server, so it cannot read localStorage. It reads the login cookie instead.

// Who is logged in? Reads the cookie and checks the token has not expired.
// (The services do the real signature check when you call them.)
export async function getServerSession() {
  const store = await cookies();
  const token = store.get(TOKEN_COOKIE)?.value;
  const payload = token ? decodeToken(token) : null;
  if (!payload?.sub || !payload?.role) return null;
  if (payload.exp && payload.exp * 1000 < Date.now()) return null;
  return { token, userId: payload.sub, userRole: payload.role, userName: payload.name || '' };
}

export class ServerFetchError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status; // 401 = not logged in or expired, 403 = wrong role, 0 = service not reachable
  }
}

// Calls one of the services from the server and sends the logged-in user's token.
// Always fresh (no caching), because it is for one particular user.
export async function serverFetch(service, path, { token, ...options } = {}) {
  const base = SERVICE_URLS[service];
  if (!base) throw new Error(`Unknown service: ${service}`);
  const auth = token ?? (await getServerSession())?.token;
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  if (auth) headers.Authorization = `Bearer ${auth}`;
  let res;
  try {
    res = await fetch(`${base}${path}`, { ...options, headers, cache: 'no-store' });
  } catch {
    throw new ServerFetchError('The service is not reachable right now', 0);
  }
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new ServerFetchError(body?.message || `Request failed (${res.status})`, res.status);
  return body;
}
