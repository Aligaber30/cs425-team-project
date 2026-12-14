'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { clearSession, getSession } from '@/lib/auth';
import Butterfly from '@/components/Butterfly';

function NavLink({ href, exact, children }) {
  const pathname = usePathname();
  const active = exact ? pathname === href : pathname.startsWith(href);
  return (
    <Link href={href} className={active ? 'active' : ''}>
      {children}
    </Link>
  );
}

export default function Header() {
  const router = useRouter();
  const pathname = usePathname();
  const [session, setSession] = useState(null);

  useEffect(() => {
    const sync = () => setSession(getSession());
    sync();
    window.addEventListener('storage', sync);
    window.addEventListener('auth-change', sync);
    return () => {
      window.removeEventListener('storage', sync);
      window.removeEventListener('auth-change', sync);
    };
  }, [pathname]);

  async function logout() {
    await clearSession(); // also removes the login cookie
    router.push('/login');
  }

  return (
    <header className="top-nav">
      <div className="brand-block">
        <Butterfly id="wing-nav" className="brand-logo" />
        <p className="brand-title">WWS Nursery</p>
      </div>
      <nav className="nav-links">
        {session ? (
          <>
            {/* Someone who is logged in came for their dashboard, so Home and About are only for visitors. */}
            <NavLink href={`/${session.userRole}`}>Dashboard</NavLink>
            <span className="nav-user-greeting">
              {session.userName || 'Hello'}
              <span className="nav-role-chip">{session.userRole}</span>
            </span>
            <button type="button" className="nav-logout-btn" onClick={logout}>Log out</button>
          </>
        ) : (
          <>
            <NavLink href="/" exact>Home</NavLink>
            <NavLink href="/about">About</NavLink>
            <NavLink href="/login">Log in</NavLink>
            <Link href="/signup" className="button button-primary button-small">Sign up</Link>
          </>
        )}
      </nav>
    </header>
  );
}
