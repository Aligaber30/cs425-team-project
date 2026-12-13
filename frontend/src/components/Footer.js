import Link from 'next/link';
import { PUBLIC_LINKS } from '@/lib/navItems';

export default function Footer() {
  return (
    <footer className="footer-note">
      <div className="footer-links">
        {PUBLIC_LINKS.map((l) => (
          <Link key={l.href} href={l.href}>{l.label}</Link>
        ))}
      </div>
      <p>WWS Nursery</p>
    </footer>
  );
}
