'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import Icon from './Icon';
import { getSession } from '@/lib/auth';
import { ROLE_LINKS } from '@/lib/navItems';

const INTRO = {
  admin: 'Approve new sign-ups and look after users and children.',
  teacher: 'Scan children in, post updates and talk to parents.',
  parent: "See your child's day as it happens and talk to the teachers.",
};

// Landing page of every dashboard: a welcome and one card per section in the menu.
export default function Overview({ role }) {
  const [name, setName] = useState('');
  useEffect(() => {
    setName(getSession()?.userName || '');
  }, []);

  const sections = ROLE_LINKS[role].filter((l) => l.href !== `/${role}`);
  return (
    <>
      <h1 className="page-title">{name ? `Welcome, ${name}` : 'Welcome'}</h1>
      <p className="page-sub">{INTRO[role]}</p>
      <div className="section-cards">
        {sections.map((l) => (
          <Link key={l.href} href={l.href} className="section-card">
            <Icon name={l.icon} size={22} />
            <strong>{l.label}</strong>
            <span>{l.hint}</span>
          </Link>
        ))}
      </div>
    </>
  );
}
