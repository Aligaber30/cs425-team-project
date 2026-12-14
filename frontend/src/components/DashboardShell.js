'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { getSession } from '@/lib/auth';
import { ROLE_LINKS } from '@/lib/navItems';
import Icon from './Icon';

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

  // On phones the menu is a scrolling strip: bring the current page's chip into view.
  useEffect(() => {
    if (allowed) {
      document.querySelector('.dash-link.active')?.scrollIntoView({ inline: 'center', block: 'nearest' });
    }
  }, [allowed, pathname]);

  if (!allowed) return <p className="checking">Checking your login…</p>;

  return (
    <div className="dash-layout">
      <aside className="dash-sidebar">
        <h2>{role} area</h2>
        {ROLE_LINKS[role].map((l) => {
          const active = l.href === `/${role}` ? pathname === l.href : pathname.startsWith(l.href);
          return (
            <Link key={l.href} href={l.href} className={`dash-link ${active ? 'active' : ''}`}>
              <Icon name={l.icon} />
              {l.label}
            </Link>
          );
        })}
      </aside>
      <section className="dash-content">{children}</section>
    </div>
  );
}
