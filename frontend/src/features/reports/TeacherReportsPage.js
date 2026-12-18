'use client';

import { useEffect, useId, useState } from 'react';
import PageHeader from '@/components/ui/PageHeader';
import Panel from '@/components/ui/Panel';
import StatTile from '@/components/ui/StatTile';
import AsyncView from '@/components/ui/AsyncView';
import FormField from '@/components/ui/FormField';
import { apiFetch } from '@/lib/api';
import { dayTitle, friendlyError, localDay, messageSummary, MOODS, NEEDS_MAX_LENGTH, NOTE_MAX_LENGTH, shiftDay } from './format';
import CareLines from './CareLines';
import MoodPill from './MoodPill';
import styles from './reports.module.css';

// One day of the teacher's class from reports-service: every child, with their report or null.
// Each answer is kept with the day it is for, so an answer that comes back late for another day is
// never shown. While a saved report reloads, the list stays on screen instead of a spinner.
function useClassDay(day) {
  const [state, setState] = useState({ day: '', data: null, error: '' });
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let current = true;
    apiFetch('reports', `/reports/classroom?day=${day}`)
      .then((data) => current && setState({ day, data, error: '' }))
      .catch((err) => current && setState({ day, data: null, error: friendlyError(err) }));
    return () => {
      current = false;
    };
  }, [day, version]);

  const mine = state.day === day;
  const reload = () => {
    if (state.error) setState({ day: '', data: null, error: '' }); // show the spinner again on "Try again"
    setVersion((v) => v + 1);
  };
  return { data: mine ? state.data : null, error: mine ? state.error : '', loading: !mine, reload };
}

// teacher/reports (CSR): runs in the browser with the teacher's login. The teacher picks a day, sees
// every child of their class, and writes or edits each child's report. Parents read it on parent/reports.
export default function TeacherReportsPage() {
  const today = localDay();
  const [day, setDay] = useState(today);
  const [openId, setOpenId] = useState('');
  const [notice, setNotice] = useState('');
  const { data, error, loading, reload } = useClassDay(day);
  const rows = data?.children ?? [];
  const written = rows.filter((r) => r.report).length;

  function pickDay(next) {
    if (!next || next > today) return; // reports are about today or an earlier day
    setDay(next);
    setOpenId('');
    setNotice('');
  }

  function finished(row, saved) {
    setOpenId('');
    setNotice(
      saved
        ? `${row.childName}'s report is saved. Their family can read it now.`
        : `${row.childName}'s report was deleted.`,
    );
    reload();
  }

  return (
    <>
      <PageHeader title="Daily reports" subtitle="Write how each child's day went. Families read it on their Daily reports page." />

      <div className={styles.dayBar} role="group" aria-label="Which day">
        <button type="button" className="day-chip" aria-pressed={day === today} onClick={() => pickDay(today)}>
          Today
        </button>
        <button type="button" className="day-chip" aria-pressed={day === shiftDay(today, -1)} onClick={() => pickDay(shiftDay(today, -1))}>
          Yesterday
        </button>
        <label className={styles.dayInput}>
          Another day
          <input type="date" className="field" value={day} max={today} onChange={(e) => pickDay(e.target.value)} />
        </label>
      </div>

      <AsyncView
        loading={loading}
        error={error}
        onRetry={reload}
        isEmpty={rows.length === 0}
        emptyTitle="No children in your class yet"
        emptyText={`When an admin adds children to ${data?.classroom || 'your class'}, they show up here.`}
      >
        <div className="stat-tiles">
          <StatTile value={written} label={`Written for ${dayTitle(day, today).toLowerCase()}`} />
          <StatTile value={rows.length - written} label="Still to write" />
          <StatTile value={rows.length} label={`Children in ${data?.classroom}`} />
        </div>

        <Panel title={`${data?.classroom} · ${dayTitle(day, today)}`}>
          {notice ? (
            <p className="form-success-box" role="status">
              {notice}
            </p>
          ) : null}
          <ul className={styles.list}>
            {rows.map((row) => (
              <ChildRow
                key={row.childId}
                row={row}
                day={day}
                open={openId === row.childId}
                onOpen={() => {
                  setOpenId(row.childId);
                  setNotice('');
                }}
                onCancel={() => setOpenId('')}
                onDone={(saved) => finished(row, saved)}
              />
            ))}
          </ul>
        </Panel>
      </AsyncView>
    </>
  );
}

function ChildRow({ row, day, open, onOpen, onCancel, onDone }) {
  const { report } = row;
  const formId = useId();
  return (
    <li className={styles.row}>
      <div className={styles.rowHead}>
        <div className={styles.rowText}>
          <h3 className={styles.childName}>{row.childName}</h3>
          {report ? <p className={styles.preview}>{report.note}</p> : <p className={styles.muted}>No report yet</p>}
          <CareLines mealsAndNaps={row.mealsAndNaps} />
          {row.messages ? <p className={styles.chat}>{messageSummary(row.messages)}</p> : null}
        </div>
        <div className={styles.rowActions}>
          {report ? <MoodPill mood={report.mood} /> : <span className="pill amber">To write</span>}
          {open ? null : (
            <button type="button" className="button button-secondary button-small" aria-expanded="false" aria-controls={formId} onClick={onOpen}>
              {report ? 'Edit' : 'Write report'}
            </button>
          )}
        </div>
      </div>
      {open ? <ReportForm id={formId} row={row} day={day} onCancel={onCancel} onDone={onDone} /> : null}
    </li>
  );
}

function ReportForm({ id, row, day, onCancel, onDone }) {
  const { report } = row;
  const [mood, setMood] = useState(report?.mood ?? '');
  const [note, setNote] = useState(report?.note ?? '');
  const [needs, setNeeds] = useState(report?.needs ?? '');
  const [errors, setErrors] = useState({});
  const [failure, setFailure] = useState('');
  const [busy, setBusy] = useState(false);
  const moodLabel = `${id}-mood`;
  // A field's error goes away as soon as the field is fixed.
  const clear = (key) => setErrors((e) => (e[key] ? { ...e, [key]: undefined } : e));

  async function save(e) {
    e.preventDefault();
    const found = {};
    if (!mood) found.mood = 'Choose how the child felt today.';
    if (!note.trim()) found.note = 'Write how the day went.';
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    setBusy(true);
    setFailure('');
    try {
      const saved = await apiFetch('reports', `/reports/child/${row.childId}/${day}`, {
        method: 'PUT',
        body: JSON.stringify({ mood, note: note.trim(), needs: needs.trim() || undefined }),
      });
      onDone(saved);
    } catch (err) {
      setFailure(friendlyError(err));
      setBusy(false);
    }
  }

  async function remove() {
    if (!window.confirm(`Delete ${row.childName}'s report? Their family will not see it any more.`)) return;
    setBusy(true);
    setFailure('');
    try {
      await apiFetch('reports', `/reports/${report._id}`, { method: 'DELETE' });
      onDone(null);
    } catch (err) {
      setFailure(friendlyError(err));
      setBusy(false);
    }
  }

  return (
    <form id={id} className={styles.form} onSubmit={save} noValidate aria-label={`${row.childName}'s report`}>
      <div className="form-field">
        <span id={moodLabel} className={styles.label}>
          How did {row.childName} feel?
        </span>
        <div className={styles.moods} role="group" aria-labelledby={moodLabel}>
          {MOODS.map((m) => (
            <button key={m.value} type="button" className="day-chip" aria-pressed={mood === m.value} onClick={() => {
                setMood(m.value);
                clear('mood');
              }}>
              {m.label}
            </button>
          ))}
        </div>
        {errors.mood ? <p className="form-error">{errors.mood}</p> : null}
      </div>

      <FormField
        id={`${id}-note`}
        label="How the day went"
        as="textarea"
        rows={4}
        value={note}
        maxLength={NOTE_MAX_LENGTH}
        onChange={(e) => {
          setNote(e.target.value);
          if (e.target.value.trim()) clear('note');
        }}
        error={errors.note}
        placeholder="What they played, ate, learned, and anything worth telling the family."
      />
      <p className={styles.counter}>
        {note.length}/{NOTE_MAX_LENGTH}
      </p>

      <FormField
        id={`${id}-needs`}
        label="Something the family should bring or do (optional)"
        value={needs}
        maxLength={NEEDS_MAX_LENGTH}
        onChange={(e) => setNeeds(e.target.value)}
        placeholder="For example: Please pack spare clothes"
      />

      {failure ? (
        <p className="form-error-box" role="alert">
          {failure}
        </p>
      ) : null}

      <div className={styles.formActions}>
        <button type="submit" className="button button-primary button-small" disabled={busy}>
          {busy ? 'Saving…' : report ? 'Save changes' : 'Save report'}
        </button>
        <button type="button" className="button button-secondary button-small" onClick={onCancel} disabled={busy}>
          Cancel
        </button>
        {report ? (
          <button type="button" className={`button button-secondary button-small ${styles.danger}`} onClick={remove} disabled={busy}>
            Delete
          </button>
        ) : null}
      </div>
    </form>
  );
}
