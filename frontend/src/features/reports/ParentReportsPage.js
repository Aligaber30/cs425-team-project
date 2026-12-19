import Link from 'next/link';
import PageHeader from '@/components/ui/PageHeader';
import Panel from '@/components/ui/Panel';
import { EmptyState, ErrorState } from '@/components/ui/States';
import { cairoTime, dayTitle, messageSummary } from './format';
import CareLines from './CareLines';
import MoodPill from './MoodPill';
import styles from './reports.module.css';

// parent/reports body. A server component (no 'use client'): the page arrives as finished HTML and
// sends no JavaScript of its own to the browser.
export default function ParentReportsPage({ children, days, today, error }) {
  return (
    <>
      <PageHeader
        title="Daily reports"
        subtitle={`How your child's day went, written by their teacher. The last ${days} days, newest first.`}
      />

      {error ? <ErrorState message={error} /> : null}
      {!error && children.length === 0 ? (
        <EmptyState title="No children yet" text="When the nursery adds your child, their daily reports appear here." />
      ) : null}

      {children.length > 1 ? (
        <nav className={styles.jump} aria-label="Your children">
          {children.map((child) => (
            <a key={child.childId} className="button button-secondary button-small" href={`#child-${child.childId}`}>
              {child.childName}
            </a>
          ))}
        </nav>
      ) : null}

      {children.map((child) => (
        <div key={child.childId} id={`child-${child.childId}`}>
          <Panel title={child.childName} actions={<span className="pill">{child.classroom}</span>}>
            {child.reports.length === 0 ? (
              <EmptyState
                title="No reports yet"
                text={`${child.childName}'s teacher has not written a report in the last ${days} days.`}
              />
            ) : (
              <ul className={styles.cards}>
                {child.reports.map((report) => (
                  <li key={report._id} className={styles.card}>
                    <div className={styles.cardHead}>
                      <h3 className={styles.cardDay}>{dayTitle(report.day, today)}</h3>
                      <MoodPill mood={report.mood} />
                    </div>
                    <p className={styles.note}>{report.note}</p>
                    {report.needs ? (
                      <p className={styles.needs}>
                        <strong>For home: </strong>
                        {report.needs}
                      </p>
                    ) : null}
                    <CareLines mealsAndNaps={report.mealsAndNaps} />
                    {report.messages ? (
                      <p className={styles.chat}>{messageSummary(report.messages, { family: 'you' })}</p>
                    ) : null}
                    <p className={styles.byline}>
                      Written by {report.teacherName}
                      {report.updatedAt ? ` · ${cairoTime(report.updatedAt)}` : ''}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      ))}

      {children.length > 0 ? (
        <p className={styles.foot}>
          A question about a report? <Link href="/parent/chat">Message the teachers</Link>.
        </p>
      ) : null}
    </>
  );
}
