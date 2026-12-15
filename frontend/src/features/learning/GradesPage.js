import Link from 'next/link';
import PageHeader from '@/components/ui/PageHeader';
import Panel from '@/components/ui/Panel';
import { EmptyState, ErrorState } from '@/components/ui/States';
import styles from '@/features/activities/activities.module.css';
import { formatDate, gradeOf } from './format';

// Parent: each of their children with their grades, built on the server (see app/parent/grades/page.js).
export default function GradesPage({ reports, error }) {
  return (
    <>
      <PageHeader title="Grades" subtitle="How your child is doing, in the teacher's words">
        <Link href="/learning" className="button button-secondary button-small">
          What the grades mean
        </Link>
      </PageHeader>

      {error ? (
        <Panel>
          <ErrorState message={error} />
          <p className="page-sub">
            <Link href="/parent/grades">Try again</Link>
          </p>
        </Panel>
      ) : reports.length === 0 ? (
        <Panel>
          <EmptyState title="No children yet" text="When the nursery registers your child, their grades appear here." />
        </Panel>
      ) : (
        reports.map(({ child, grades }) => (
          <Panel key={child._id} tone="plain" title={child.name} actions={<span className="pill">{child.classroom}</span>}>
            {grades.length === 0 ? (
              <EmptyState title="No grades yet" text={`${child.name}'s grades appear here when a teacher adds them.`} />
            ) : (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Subject</th>
                      <th>Grade</th>
                      <th>Note</th>
                      <th>Teacher</th>
                      <th>Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {grades.map((g) => (
                      <tr key={g._id}>
                        <td>{g.subject}</td>
                        <td>
                          <span className={`pill ${gradeOf(g.grade).tone} ${styles.nowrap}`}>{gradeOf(g.grade).label}</span>
                        </td>
                        <td>{g.note || '—'}</td>
                        <td>{g.teacherName}</td>
                        <td className={styles.nowrap}>{formatDate(g.createdAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>
        ))
      )}
    </>
  );
}
