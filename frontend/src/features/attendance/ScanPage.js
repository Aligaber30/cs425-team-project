'use client';

import { useCallback, useMemo, useRef, useState } from 'react';
import PageHeader from '@/components/ui/PageHeader';
import Panel from '@/components/ui/Panel';
import StatTile from '@/components/ui/StatTile';
import AsyncView from '@/components/ui/AsyncView';
import FormField from '@/components/ui/FormField';
import { apiFetch } from '@/lib/api';
import { useFetch } from '@/lib/useFetch';
import QrCamera from './QrCamera';
import { countDay, formatTime, friendlyError, recordStatus, todayYmd } from './format';
import { useAttendanceFeed } from './useAttendanceFeed';
import styles from './attendance.module.css';

// Teacher: check children in and out by scanning their QR card (camera) or typing the code
// (a USB QR reader types the code and presses Enter, so it works with the same field).
//   1st scan of the day -> check-in, 2nd -> check-out, 3rd -> "already checked in and out".
// The list of today's scans updates live: scans by other teachers appear without a refresh.
export default function ScanPage() {
  const today = todayYmd();
  const attendance = useFetch('attendance', `/attendance?date=${today}`);
  // Names and classrooms for the list. attendance-service only stores the child's id.
  const children = useFetch('children', '/children');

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
  const counts = countDay(records);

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
        <StatTile value={records.length} label="Records today" />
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
            <li>A child marked absent becomes present when scanned.</li>
          </ol>
        </Panel>
      </div>

      <Panel title={`Today · ${new Date().toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' })}`}>
        <AsyncView
          loading={attendance.loading}
          error={attendance.error ? friendlyError({ message: attendance.error }, 'attendance-service') : ''}
          onRetry={attendance.reload}
          isEmpty={records.length === 0}
          emptyTitle="No scans yet today"
          emptyText="Children appear here as soon as they are checked in."
        >
          {children.error ? (
            <p className="form-error">Child names could not be loaded ({children.error}). Showing ids instead.</p>
          ) : null}
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Child</th>
                  <th>Class</th>
                  <th>Status</th>
                  <th>Check-in</th>
                  <th>Check-out</th>
                </tr>
              </thead>
              <tbody>
                {records.map((r) => {
                  const child = childById.get(r.childId);
                  const status = recordStatus(r);
                  return (
                    <tr key={r._id}>
                      <td>{child ? child.name : r.childId}</td>
                      <td>{child ? child.classroom : '—'}</td>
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
    </>
  );
}
