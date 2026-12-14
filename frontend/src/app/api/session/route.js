import { cookies } from 'next/headers';
import { decodeToken, TOKEN_COOKIE } from '@/lib/sessionCookie';

// Keeps the login token in an HTTP-only cookie so server-rendered pages can read it.
//   POST   /api/session  { token }   after a successful login
//   DELETE /api/session              on log out
// JavaScript in the browser cannot read this cookie, which makes it safer than localStorage.

function sameSite(request) {
  const origin = request.headers.get('origin');
  return !origin || new URL(origin).host === request.headers.get('host');
}

export async function POST(request) {
  if (!sameSite(request)) return Response.json({ message: 'Not allowed' }, { status: 403 });
  const { token } = await request.json().catch(() => ({}));
  const payload = typeof token === 'string' && token.length < 4096 ? decodeToken(token) : null;
  if (!payload?.sub || !payload?.role) return Response.json({ message: 'Invalid token' }, { status: 400 });

  // Live for as long as the token itself does (auth-service puts the expiry inside it).
  const secondsLeft = payload.exp ? payload.exp - Math.floor(Date.now() / 1000) : 60 * 60 * 24;
  if (secondsLeft <= 0) return Response.json({ message: 'Token has expired' }, { status: 400 });

  const store = await cookies();
  store.set(TOKEN_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: secondsLeft,
  });
  return Response.json({ ok: true });
}

export async function DELETE(request) {
  if (!sameSite(request)) return Response.json({ message: 'Not allowed' }, { status: 403 });
  const store = await cookies();
  store.delete(TOKEN_COOKIE);
  return Response.json({ ok: true });
}
