'use client';

import { useCallback, useMemo, useRef, useState } from 'react';
import PageHeader from '@/components/ui/PageHeader';
import Panel from '@/components/ui/Panel';
import StatTile from '@/components/ui/StatTile';
import AsyncView from '@/components/ui/AsyncView';
import FormField from '@/components/ui/FormField';
import { apiFetch } from '@/lib/api';
import { getSession } from '@/lib/auth';
import { useFetch } from '@/lib/useFetch';
import QrCamera from './QrCamera';
import { canMarkAbsent, countDay, formatTime, friendlyError, recordStatus, todayYmd } from './format';
import { useAttendanceFeed } from './useAttendanceFeed';
import styles from './attendance.module.css';

// Teacher: check children in and out by scanning their QR card (camera) or typing the code
// (a USB QR reader types the code and presses Enter, so it works with the same field).
//   1st scan of the day -> check-in, 2nd -> check-out, 3rd -> "already checked in and out".
// The class list shows every child of the teacher's class (or all classes) with today's status,
// and lets the teacher mark a child who has not arrived as absent. Scans by other teachers appear
// without a refresh.
export default function ScanPage() {
  const today = todayYmd();
  const attendance = useFetch('attendance', `/attendance?date=${today}`);
  // Names and classrooms for the list. attendance-service only stores the child's id.
  const children = useFetch('children', '/children');
  // The teacher's own classroom is kept by users-service (set when an admin approves the teacher).
  const [session] = useState(() => getSession());
  const me = useFetch('users', `/users/${encodeURIComponent(session?.userId || '')}`);
  const myClass = typeof me.data?.classroom === 'string' ? me.data.classroom.trim() : '';
  const [classView, setClassView] = useState('mine');
  const shownClass = myClass && classView === 'mine' ? myClass : '';
  const [busyId, setBusyId] = useState('');
  const [listError, setListError] = useState('');

  const [mode, setMode] = useState('type');
  const [code, setCode] = useState('');
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState(null);
  const [toasts, setToasts] = useState([]);
  const inputRef = useRef(null);
  const sendingRef = useRef(false);

  const records = Array.isArray(attendance.data) ? attendance.data : [];
  const childById = useMemo(() => {
    const map = new Map();
    (Array.isArray(children.data) ? children.data : []).forEach((c) => map.set(c._id, c));
    return map;
  }, [children.data]);
  // Today's record for each child (the list comes newest first, so the first one wins).
  const recordByChild = useMemo(() => {
    const map = new Map();
    records.forEach((r) => {
      if (!map.has(r.childId)) map.set(r.childId, r);
    });
    return map;
  }, [records]);

  // One row per child in the chosen class, with today's record if there is one. In "All classes",
  // records of children that no longer exist are listed too, so nothing scanned today is hidden.
  const rows = useMemo(() => {
    const list = (Array.isArray(children.data) ? children.data : [])
      .filter((c) => !shownClass || (c.classroom || '').trim().toLowerCase() === shownClass.toLowerCase())
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((c) => ({ key: c._id, child: c, record: recordByChild.get(c._id) }));
    if (!shownClass) {
      records
        .filter((r) => !childById.has(r.childId))
        .forEach((r) => list.push({ key: r._id, child: null, record: r }));
    }
    return list;
  }, [children.data, shownClass, recordByChild, records, childById]);

  const shownRecords = rows.map((r) => r.record).filter(Boolean);
  const counts = countDay(shownRecords);
  const notArrived = rows.filter((r) => canMarkAbsent(r.record)).length;

  const reloadAttendance = attendance.reload;
  const showToast = useCallback((text) => {
    const id = `${Date.now()}-${Math.random()}`;
    setToasts((t) => [...t, { id, text }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 6000);
  }, []);

  // Another teacher (or this one) checked a child in or out: refresh today's list.
  const live = useAttendanceFeed(
    useCallback(
      (update) => {
        reloadAttendance();
        showToast(update.message);
      },
      [reloadAttendance, showToast],
    ),
  );

  const scan = useCallback(
    async (raw) => {
      const value = String(raw || '').trim();
      if (!value) {
        setResult({ kind: 'error', text: 'Type or scan a QR code first.' });
        return;
      }
      if (sendingRef.current) return; // one scan at a time
      sendingRef.current = true;
      setSending(true);
      try {
        const res = await apiFetch('attendance', '/attendance/scan', {
          method: 'POST',
          body: JSON.stringify({ code: value }),
        });
        setResult({
          kind: res.action === 'already-complete' ? 'neutral' : 'success',
          text: res.message,
          detail: `${res.child.code} · ${res.child.classroom} · in ${formatTime(res.attendance.checkInTime)}, out ${formatTime(res.attendance.checkOutTime)}`,
        });
        setCode('');
        reloadAttendance();
      } catch (err) {
        setResult({ kind: 'error', text: friendlyError(err, 'attendance-service') });
      } finally {
        // Always empty the box: a USB QR reader types the next code straight after this one.
        setCode('');
        sendingRef.current = false;
        setSending(false);
        inputRef.current?.focus();
      }
    },
    [reloadAttendance],
  );

  // Mark a child who has not arrived as absent: a new record for today, or the existing
  // "not arrived yet" record changed to absent. Undo turns it back into "not arrived yet".
  const setAbsent = useCallback(
    async (row, absent) => {
      setBusyId(row.key);
      setListError('');
      try {
        if (row.record) {
          await apiFetch('attendance', `/attendance/${row.record._id}`, {
            method: 'PATCH',
            body: JSON.stringify({ status: absent ? 'absent' : 'present' }),
          });
        } else {
          await apiFetch('attendance', '/attendance', {
            method: 'POST',
            body: JSON.stringify({ childId: row.child._id, date: new Date().toISOString(), status: 'absent' }),
          });
        }
        showToast(absent ? `${row.child?.name || 'The child'} is marked absent today.` : `${row.child?.name || 'The child'} is no longer marked absent.`);
        reloadAttendance();
      } catch (err) {
        setListError(friendlyError(err, 'attendance-service'));
      } finally {
        setBusyId('');
      }
    },
    [reloadAttendance, showToast],
  );

  const onSubmit = (e) => {
    e.preventDefault();
    scan(code);
  };

  return (
    <>
      <PageHeader title="QR attendance" subtitle="Scan a child's QR card to check them in or out">
        <span className={`pill ${live ? 'green' : ''} ${styles.nowrap}`} title="Scans from every teacher appear here straight away">
          {live ? 'Live updates on' : 'Live updates off'}
        </span>
      </PageHeader>

      <div className="toast-stack" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className="toast">
            {t.text}
          </div>
        ))}
      </div>

      <div className="stat-tiles">
        <StatTile value={counts.here} label="At the nursery now" />
        <StatTile value={counts.pickedUp} label="Picked up" />
        <StatTile value={counts.absent} label="Absent" />
        <StatTile value={notArrived} label="Not arrived yet" />
      </div>

      <div className={styles.scanGrid}>
        <Panel title="Scan">
          <div className="filter-chips" role="group" aria-label="How to scan">
            <button type="button" className="day-chip" aria-pressed={mode === 'type'} onClick={() => setMode('type')}>
              Type or QR reader
            </button>
            <button type="button" className="day-chip" aria-pressed={mode === 'camera'} onClick={() => setMode('camera')}>
              Camera
            </button>
          </div>

          {mode === 'camera' ? (
            <QrCamera onScan={scan} />
          ) : (
            <form className={styles.scanForm} onSubmit={onSubmit}>
              <FormField
                label="QR code"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="e.g. WWS-0001"
                autoComplete="off"
                autoFocus
                ref={inputRef}
              />
              <button type="submit" className="button button-primary" disabled={sending}>
                {sending ? 'Scanning…' : 'Scan'}
              </button>
            </form>
          )}

          <div className={styles.result} aria-live="polite">
            {result ? (
              <div className={result.kind === 'error' ? 'form-error-box' : result.kind === 'neutral' ? styles.neutralBox : 'form-success-box'}>
                {result.text}
                {result.detail ? (
                  <>
                    <br />
                    <small>{result.detail}</small>
                  </>
                ) : null}
              </div>
            ) : null}
          </div>
        </Panel>

        <Panel title="How it works" tone="plain">
          <ol className={styles.hint}>
            <li>First scan of the day: the child is checked in.</li>
            <li>Second scan: the child is checked out (picked up).</li>
            <li>Any later scan that day only shows that both are done.</li>
            <li>A child who has not come can be marked absent in the class list below.</li>
            <li>A child marked absent becomes present when scanned.</li>
          </ol>
        </Panel>
      </div>

      <Panel title={`Today · ${new Date().toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' })}`}>
        {myClass ? (
          <div className="filter-chips" role="group" aria-label="Which children to show">
            <button type="button" className="day-chip" aria-pressed={classView === 'mine'} onClick={() => setClassView('mine')}>
              My class ({myClass})
            </button>
            <button type="button" className="day-chip" aria-pressed={classView === 'all'} onClick={() => setClassView('all')}>
              All classes
            </button>
          </div>
        ) : null}
        {listError ? <p className="form-error">{listError}</p> : null}
        <AsyncView
          loading={attendance.loading || children.loading}
          error={
            attendance.error
              ? friendlyError({ message: attendance.error }, 'attendance-service')
              : children.error
                ? friendlyError({ message: children.error }, 'children-service')
                : ''
          }
          onRetry={() => {
            attendance.reload();
            children.reload();
          }}
          isEmpty={rows.length === 0}
          emptyTitle={shownClass ? `No children in ${shownClass} yet` : 'No children yet'}
          emptyText={
            shownClass
              ? 'A child appears here when an admin adds them with exactly this class name. Try "All classes".'
              : 'An admin adds children on the Children page.'
          }
        >
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Child</th>
                  <th>Class</th>
                  <th>Status</th>
                  <th>Check-in</th>
                  <th>Check-out</th>
                  <th>
                    Action
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const { child, record } = row;
                  const status = recordStatus(record);
                  const busy = busyId === row.key;
                  return (
                    <tr key={row.key}>
                      <td>{child ? child.name : record.childId}</td>
                      <td>{child ? child.classroom : '—'}</td>
                      <td>
                        <span className={`pill ${status.tone} ${styles.nowrap}`}>{status.label}</span>
                      </td>
                      <td>{formatTime(record?.checkInTime)}</td>
                      <td>{formatTime(record?.checkOutTime)}</td>
                      <td className={styles.nowrap}>
                        {child && canMarkAbsent(record) ? (
                          <button type="button" className="button button-secondary button-small" disabled={busy} onClick={() => setAbsent(row, true)}>
                            {busy ? 'Saving…' : 'Mark absent'}
                          </button>
                        ) : null}
                        {child && record?.status === 'absent' ? (
                          <button type="button" className="button button-secondary button-small" disabled={busy} onClick={() => setAbsent(row, false)}>
                            {busy ? 'Saving…' : 'Undo'}
                          </button>
                        ) : null}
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
