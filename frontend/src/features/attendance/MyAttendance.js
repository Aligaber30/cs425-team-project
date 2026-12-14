'use client';

import { useCallback, useState } from 'react';
import Link from 'next/link';
import Panel from '@/components/ui/Panel';
import StatTile from '@/components/ui/StatTile';
import AsyncView from '@/components/ui/AsyncView';
import { getSession } from '@/lib/auth';
import { useFetch } from '@/lib/useFetch';
import { countDay, formatDay, formatTime, friendlyError, recordStatus } from './format';
import { useAttendanceFeed } from './useAttendanceFeed';
import styles from './attendance.module.css';

// The parent's own part of parent/attendance. It runs in the browser with the parent's
// login: their children (children-service), the chosen child's history (attendance-service)
// and a live message the moment a teacher checks one of their children in or out.
export default function MyAttendance() {
  const [session] = useState(() => getSession());
  const kids = useFetch('children', `/children/parent/${encodeURIComponent(session?.userId || '')}`);
  const children = Array.isArray(kids.data) ? kids.data : [];

  const [chosenId, setChosenId] = useState('');
  const chosen = children.find((c) => c._id === chosenId) || children[0];

  return (
    <AsyncView
      loading={kids.loading}
      error={kids.error ? friendlyError({ message: kids.error }, 'children-service') : ''}
      onRetry={kids.reload}
      isEmpty={children.length === 0}
      emptyTitle="No children yet"
      emptyText="When the nursery registers your child, their attendance appears here."
    >
      {children.length > 1 ? (
        <div className="filter-chips" role="group" aria-label="Choose a child">
          {children.map((c) => (
            <button key={c._id} type="button" className="day-chip" aria-pressed={chosen?._id === c._id} onClick={() => setChosenId(c._id)}>
              {c.name}
            </button>
          ))}
        </div>
      ) : null}
      {chosen ? <ChildHistory key={chosen._id} child={chosen} family={children} /> : null}
    </AsyncView>
  );
}

function ChildHistory({ child, family }) {
  const { data, loading, error, reload } = useFetch('attendance', `/attendance/child/${encodeURIComponent(child._id)}`);
  const records = Array.isArray(data) ? data : [];
  const [latest, setLatest] = useState(null);

  // Only this parent's children arrive here: the service sends each update to the
  // child's own parent and to the staff, never to other parents.
  const live = useAttendanceFeed(
    useCallback(
      (update) => {
        if (!family.some((c) => c._id === update.child._id)) return;
        const time = formatTime(update.action === 'check-out' ? update.attendance.checkOutTime : update.attendance.checkInTime);
        setLatest(`${update.child.name} was ${update.action === 'check-out' ? 'picked up' : 'checked in'} at ${time}.`);
        if (update.child._id === child._id) reload();
      },
      [family, child._id, reload],
    ),
  );

  const today = records.find((r) => new Date(r.date).toDateString() === new Date().toDateString());
  const month = records.filter((r) => {
    const d = new Date(r.date);
    const now = new Date();
    return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
  });
  const monthCounts = countDay(month);

  return (
    <Panel
      title={`${child.name}'s attendance`}
      actions={
        <span className={`pill ${live ? 'green' : ''} ${styles.nowrap}`} title="Check-ins appear here the moment the teacher scans">
          {live ? 'Live updates on' : 'Live updates off'}
        </span>
      }
    >
      {latest ? (
        <p className="form-success-box" role="status">
          {latest}
        </p>
      ) : null}

      <AsyncView
        loading={loading}
        error={error ? friendlyError({ message: error }, 'attendance-service') : ''}
        onRetry={reload}
        isEmpty={records.length === 0}
        emptyTitle="No attendance yet"
        emptyText={`${child.name}'s check-ins and pick-ups appear here after the first scan.`}
        emptyAction={
          <Link href="/attendance-rules" className="button button-secondary button-small">
            How attendance works
          </Link>
        }
      >
        <div className="stat-tiles">
          <StatTile value={todayTile(today).value} label={todayTile(today).label} />
          <StatTile value={month.length - monthCounts.absent} label="Days present this month" />
          <StatTile value={monthCounts.absent} label="Days absent this month" />
        </div>
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Day</th>
                <th>Status</th>
                <th>Check-in</th>
                <th>Pick-up</th>
              </tr>
            </thead>
            <tbody>
              {records.map((r) => {
                const status = recordStatus(r);
                return (
                  <tr key={r._id}>
                    <td>{formatDay(r.date)}</td>
                    <td>
                      <span className={`pill ${status.tone} ${styles.nowrap}`}>{status.label}</span>
                    </td>
                    <td>{formatTime(r.checkInTime)}</td>
                    <td>{formatTime(r.checkOutTime)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </AsyncView>
    </Panel>
  );
}

// The "Today" tile: a time, not a word, so it fits the big number style.
function todayTile(record) {
  if (!record) return { value: '—', label: 'Not checked in yet today' };
  if (record.status === 'absent') return { value: '—', label: 'Absent today' };
  if (record.checkOutTime) return { value: formatTime(record.checkOutTime), label: 'Picked up today' };
  if (record.checkInTime) return { value: formatTime(record.checkInTime), label: 'Checked in today' };
  return { value: '—', label: 'Expected today' };
}
