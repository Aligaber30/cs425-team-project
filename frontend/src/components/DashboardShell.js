'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { getSession } from '@/lib/auth';
import { ROLE_LINKS } from '@/lib/navItems';

// Wraps every page of /admin, /teacher and /parent:
// - sends visitors who are not logged in (or have the wrong role) to /login
// - shows the sidebar for that role
export default function DashboardShell({ role, children }) {
  const router = useRouter();
  const pathname = usePathname();
  const [allowed, setAllowed] = useState(false);

  useEffect(() => {
    const session = getSession();
    if (!session || session.userRole !== role) {
      router.replace('/login');
    } else {
      setAllowed(true);
    }
  }, [role, router]);

  if (!allowed) return <p style={{ padding: '2rem' }}>Checking your login…</p>;

  return (
    <div className="dash-layout">
      <aside className="dash-sidebar">
        <h2>{role}</h2>
        {ROLE_LINKS[role].map((l) => {
          const active = l.href === `/${role}` ? pathname === l.href : pathname.startsWith(l.href);
          return (
            <Link key={l.href} href={l.href} className={`dash-link ${active ? 'active' : ''}`}>
              <span>{l.icon}</span>
              {l.label}
            </Link>
          );
        })}
      </aside>
      <section className="dash-content">{children}</section>
    </div>
  );
}
