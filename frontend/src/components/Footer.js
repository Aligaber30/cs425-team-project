'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { PUBLIC_LINKS } from '@/lib/navItems';

export default function Footer() {
  const pathname = usePathname();
  return (
    <footer className="footer-note">
      <div className="footer-links">
        {PUBLIC_LINKS.map((l) => (
          <Link key={l.href} href={l.href} className={pathname === l.href ? 'active' : ''}>{l.label}</Link>
        ))}
      </div>
      <p>WWS Nursery</p>
    </footer>
  );
}
