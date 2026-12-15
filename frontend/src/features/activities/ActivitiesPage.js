'use client';

import { useState } from 'react';
import Link from 'next/link';
import PageHeader from '@/components/ui/PageHeader';
import Panel from '@/components/ui/Panel';
import AsyncView from '@/components/ui/AsyncView';
import FormField from '@/components/ui/FormField';
import ConfirmDelete from './ConfirmDelete';
import { apiFetch } from '@/lib/api';
import { useFetch } from '@/lib/useFetch';
import { formatDay, formatTime, friendlyError } from '@/features/attendance/format';
import { useClassrooms } from './useClassrooms';
import { useNow } from './useLiveBoard';
import styles from './activities.module.css';

const EMPTY = { title: '', durationMinutes: '20', description: '' };

// Teacher: start an activity (it appears on the class's live board), end it early, or delete it.
export default function ActivitiesPage() {
  const { data, loading, error, reload } = useFetch('activities', '/activities');
  const now = useNow();
  const [notice, setNotice] = useState('');
  const [endError, setEndError] = useState({});

  const activities = Array.isArray(data) ? data : [];

  async function end(activity) {
    setEndError({});
    try {
      await apiFetch('activities', `/activities/${activity._id}/end`, { method: 'PATCH' });
      setNotice(`${activity.title} has ended.`);
      reload();
    } catch (err) {
      setEndError({ [activity._id]: friendlyError(err, 'activities-service') });
    }
  }

  return (
    <>
      <PageHeader title="Activities" subtitle="Start what the class is doing now. It appears on the live board.">
        <Link href="/teacher/board" className="button button-secondary button-small">
          Open the live board
        </Link>
      </PageHeader>

      {notice ? (
        <p className={`form-success-box ${styles.notice}`} role="status">
          {notice}
        </p>
      ) : null}

      <Panel title="Start an activity">
        <StartForm
          onStarted={(activity) => {
            setNotice(`${activity.title} is now live in ${activity.classroom}.`);
            reload();
          }}
        />
      </Panel>

      <Panel title="Latest activities" tone="plain">
        <AsyncView
          loading={loading && !data}
          error={error ? friendlyError({ message: error }, 'activities-service') : ''}
          onRetry={reload}
          isEmpty={activities.length === 0}
          emptyTitle="No activities yet"
          emptyText="Start the first one above."
        >
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Activity</th>
                  <th>Class</th>
                  <th>When</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {activities.map((a) => {
                  const live = Date.parse(a.endsAt) > now;
                  return (
                    <tr key={a._id}>
                      <td>{a.title}</td>
                      <td>{a.classroom}</td>
                      <td className={styles.nowrap}>
                        {formatDay(a.startedAt)}, {formatTime(a.startedAt)} to {formatTime(a.endsAt)}
                      </td>
                      <td>
                        <span className={`pill ${live ? 'green' : ''}`}>{live ? 'Live' : 'Finished'}</span>
                      </td>
                      <td>
                        <div className={`row-actions ${styles.nowrap}`}>
                          {live ? (
                            <button type="button" className="button button-secondary button-small" onClick={() => end(a)}>
                              End now
                            </button>
                          ) : null}
                          <ConfirmDelete
                            service="activities"
                            path={`/activities/${a._id}`}
                            onDeleted={() => {
                              setNotice(`${a.title} was deleted.`);
                              reload();
                            }}
                          />
                        </div>
                        {endError[a._id] ? <p className="form-error">{endError[a._id]}</p> : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </AsyncView>
      </Panel>
    </>
  );
}

function StartForm({ onStarted }) {
  const rooms = useClassrooms();
  const [chosen, setChosen] = useState('');
  const [values, setValues] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [saving, setSaving] = useState(false);
  const classroom = chosen || rooms.first;
  const set = (key) => (e) => setValues((v) => ({ ...v, [key]: e.target.value }));

  async function submit(e) {
    e.preventDefault();
    // The same rules activities-service checks (StartActivityDto).
    const found = {};
    const minutes = Number(values.durationMinutes);
    if (!values.title.trim()) found.title = 'Enter what the class will do.';
    if (!Number.isInteger(minutes) || minutes < 1 || minutes > 180) found.durationMinutes = 'Enter 1 to 180 minutes.';
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    setSaving(true);
    setSubmitError('');
    try {
      const activity = await apiFetch('activities', '/activities', {
        method: 'POST',
        body: JSON.stringify({ ...values, classroom, durationMinutes: minutes }),
      });
      setValues(EMPTY);
      onStarted(activity);
    } catch (err) {
      setSubmitError(friendlyError(err, 'activities-service'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <AsyncView
      loading={rooms.loading}
      error={rooms.error ? friendlyError({ message: rooms.error }, 'children-service') : ''}
      onRetry={rooms.reload}
      isEmpty={rooms.classrooms.length === 0}
      emptyTitle="No classes yet"
      emptyText="When an admin adds children, their classes appear here."
    >
      <form onSubmit={submit} noValidate>
        <div className={styles.formGrid}>
          <FormField label="Class" as="select" value={classroom} onChange={(e) => setChosen(e.target.value)}>
            {rooms.classrooms.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </FormField>
          <FormField label="Activity" value={values.title} onChange={set('title')} error={errors.title} maxLength={80} placeholder="Finger painting" />
          <FormField label="Minutes" type="number" min="1" max="180" value={values.durationMinutes} onChange={set('durationMinutes')} error={errors.durationMinutes} />
          <FormField label="Details (optional)" value={values.description} onChange={set('description')} maxLength={300} />
        </div>
        {submitError ? (
          <p className="form-error-box" role="alert">
            {submitError}
          </p>
        ) : null}
        <p className="page-sub">If this class already has a live activity, it ends when you start a new one.</p>
        <button type="submit" className="button button-primary" disabled={saving}>
          {saving ? 'Starting…' : 'Start now'}
        </button>
      </form>
    </AsyncView>
  );
}
