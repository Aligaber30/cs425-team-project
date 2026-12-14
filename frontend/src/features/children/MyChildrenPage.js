import Link from 'next/link';
import PageHeader from '@/components/ui/PageHeader';
import Panel from '@/components/ui/Panel';
import { EmptyState, ErrorState } from '@/components/ui/States';
import styles from '@/features/attendance/attendance.module.css';
import ChildQr from './ChildQr';

// Parent: their own children, built on the server (see app/parent/children/page.js).
// children is the list from children-service, or null when it could not be loaded.
export default function MyChildrenPage({ parentName, children, error }) {
  return (
    <>
      <PageHeader title="My children" subtitle={parentName ? `Hello ${parentName}, here is everyone you have at the nursery` : 'Your children at the nursery'}>
        <Link href="/parent/attendance" className="button button-secondary button-small">
          See attendance
        </Link>
      </PageHeader>

      <Panel>
        {error ? (
          <>
            <ErrorState message={error} />
            <p className="page-sub">
              <Link href="/parent/children">Try again</Link>
            </p>
          </>
        ) : children.length === 0 ? (
          <EmptyState title="No children yet" text="When the nursery registers your child, they appear here with their QR card." />
        ) : (
          <div className={styles.cards}>
            {children.map((c) => (
              <article key={c._id} className={styles.childCard}>
                <h3>{c.name}</h3>
                <dl>
                  <dt>Age</dt>
                  <dd>{c.age}</dd>
                  <dt>Class</dt>
                  <dd>{c.classroom}</dd>
                  <dt>Since</dt>
                  <dd>{new Date(c.createdAt).toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' })}</dd>
                </dl>
                <ChildQr code={c.code} name={c.name} />
                <p className="page-sub">Show this code at drop-off and pick-up.</p>
              </article>
            ))}
          </div>
        )}
      </Panel>
    </>
  );
}
