'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { clearSession, getSession } from '@/lib/auth';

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

  function logout() {
    clearSession();
    router.push('/login');
  }

  return (
    <header className="top-nav">
      <div className="brand-block">
        <Image src="/wws-icon.jpeg" alt="WWS Nursery logo" width={70} height={70} className="brand-logo" priority />
        <div>
          <p className="brand-title">WWS Nursery</p>
        </div>
      </div>
      <nav className="nav-links">
        <NavLink href="/" exact>Home</NavLink>
        <NavLink href="/about">About</NavLink>
        {session ? (
          <>
            <NavLink href={`/${session.userRole}`}>Dashboard</NavLink>
            <span className="nav-user-greeting">
              {session.userName || 'Hello'}
              <span className="nav-role-chip">{session.userRole}</span>
            </span>
            <button type="button" className="nav-logout-btn" onClick={logout}>Log out</button>
          </>
        ) : (
          <>
            <NavLink href="/login">Login</NavLink>
            <NavLink href="/signup">Sign Up</NavLink>
          </>
        )}
      </nav>
    </header>
  );
}
