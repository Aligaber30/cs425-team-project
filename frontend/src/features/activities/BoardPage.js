'use client';

import { useState } from 'react';
import Link from 'next/link';
import PageHeader from '@/components/ui/PageHeader';
import Panel from '@/components/ui/Panel';
import AsyncView from '@/components/ui/AsyncView';
import { EmptyState } from '@/components/ui/States';
import { formatTime, friendlyError } from '@/features/attendance/format';
import { useClassrooms } from './useClassrooms';
import { formatCountdown, useLiveBoard, useNow } from './useLiveBoard';
import styles from './activities.module.css';

// Teacher: the classroom screen. Shows what the class is doing now and how long is left.
export default function BoardPage() {
  const rooms = useClassrooms();
  const [chosen, setChosen] = useState('');
  const classroom = chosen || rooms.first;

  return (
    <>
      <PageHeader title="Live board" subtitle="What the class is doing right now, and how long is left">
        <Link href="/teacher/activities" className="button button-secondary button-small">
          Start an activity
        </Link>
      </PageHeader>

      <AsyncView
        loading={rooms.loading}
        error={rooms.error ? friendlyError({ message: rooms.error }, 'children-service') : ''}
        onRetry={rooms.reload}
        isEmpty={rooms.classrooms.length === 0}
        emptyTitle="No classes yet"
        emptyText="When an admin adds children, their classes appear here."
      >
        {rooms.classrooms.length > 1 ? (
          <div className="filter-chips" role="group" aria-label="Choose a class">
            {rooms.classrooms.map((c) => (
              <button key={c} type="button" className="day-chip" aria-pressed={classroom === c} onClick={() => setChosen(c)}>
                {c}
              </button>
            ))}
          </div>
        ) : null}
        <LiveBoard classroom={classroom} />
      </AsyncView>
    </>
  );
}

function LiveBoard({ classroom }) {
  const { board, clockOffset, error } = useLiveBoard(classroom);
  const now = useNow() + clockOffset;
  const activity = board?.current;
  const left = activity ? Date.parse(activity.endsAt) - now : 0;

  return (
    <Panel
      title={classroom}
      actions={
        <span className={`pill ${board && !error ? 'green' : 'pink'} ${styles.nowrap}`} role="status">
          {error ? 'Reconnecting…' : board ? 'Live' : 'Connecting…'}
        </span>
      }
    >
      <AsyncView
        loading={!board && !error}
        // A failed question only replaces the board when there is nothing to show yet.
        error={!board && error ? friendlyError({ message: error }, 'activities-service') : ''}
      >
        {activity ? (
          <div className={styles.board}>
            <h3 aria-live="polite">{activity.title}</h3>
            <p className={styles.countdown} role="timer" aria-label="Time left">
              {left > 0 ? formatCountdown(left) : "Time's up"}
            </p>
            <progress
              aria-label="Time passed"
              max={activity.durationMinutes * 60_000}
              value={Math.max(0, activity.durationMinutes * 60_000 - left)}
            />
            {activity.description ? <p className={styles.details}>{activity.description}</p> : null}
            <p className={styles.details}>
              Ends at {formatTime(activity.endsAt)}
              {activity.teacherName ? ` · ${activity.teacherName}` : ''}
            </p>
          </div>
        ) : (
          <EmptyState title="Nothing on right now" text="The next activity appears here as soon as a teacher starts it." />
        )}
      </AsyncView>
    </Panel>
  );
}
