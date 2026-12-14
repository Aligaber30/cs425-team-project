// The login token is kept in two places:
//   1. localStorage, so browser pages can send it to the services (lib/auth.js, lib/api.js)
//   2. an HTTP-only cookie called "wws_token", so SERVER-rendered pages (SSR) can see who is logged in
// This file is shared by both sides and imports nothing from Next.js.
export const TOKEN_COOKIE = 'wws_token';

// Reads the content of a login token (JWT) WITHOUT checking its signature.
// Only use it to decide what to show or where to redirect. The services check the signature
// on every request, so a forged token never gets any data.
export function decodeToken(token) {
  try {
    const part = String(token).split('.')[1];
    if (!part) return null;
    const json = atob(part.replace(/-/g, '+').replace(/_/g, '/'));
    // atob gives bytes; decode them as UTF-8 so names with accents or Arabic letters stay readable.
    const text = new TextDecoder().decode(Uint8Array.from(json, (c) => c.charCodeAt(0)));
    const payload = JSON.parse(text);
    return payload && typeof payload === 'object' ? payload : null;
  } catch {
    return null;
  }
}
