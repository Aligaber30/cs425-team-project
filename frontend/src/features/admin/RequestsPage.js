'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import PageHeader from '@/components/ui/PageHeader';
import Panel from '@/components/ui/Panel';
import AsyncView from '@/components/ui/AsyncView';
import { apiFetch } from '@/lib/api';
import { getSession } from '@/lib/auth';
import { SERVICE_URLS } from '@/lib/config';
import { useFetch } from '@/lib/useFetch';
import { friendlyError } from '@/features/auth/errors';
import { REJECT_REASONS, formatWhen, reviewLine } from './reviewTrail';

const TABS = [
  { key: 'pending', label: 'Waiting' },
  { key: 'approved', label: 'Approved' },
  { key: 'rejected', label: 'Rejected' },
  { key: 'all', label: 'All' },
];

// The small pill next to the title: the state of the live feed.
const FEED = {
  connecting: { text: 'Connecting…', tone: '' },
  live: { text: 'Live alerts on', tone: 'green' },
  reconnecting: { text: 'Reconnecting…', tone: 'amber' },
  off: { text: 'Live alerts off', tone: 'pink' },
};

// Admin: review sign-up requests. A live alert (Server-Sent Events from registration-service)
// pops up the moment someone requests an account, and the list refreshes by itself.
// If the feed drops, the page says "Reconnecting…" and reloads the list when the feed is back,
// so requests that arrived in the meantime are not missed.
// Every decision shows who made it and when (the review trail), and a rejection needs a reason.
// `initialRows` comes from the server (SSR) for the first tab, so the table is in the page already.
export default function RequestsPage({ initialRows = null }) {
  const [tab, setTab] = useState('pending');
  const { data, loading, error, reload } = useFetch('registration', tab === 'all' ? '/registrations' : `/registrations?status=${tab}`, {
    initialData: initialRows,
  });
  const rows = Array.isArray(data) ? data : [];

  const [classrooms, setClassrooms] = useState({});
  const [reasons, setReasons] = useState({});
  const [busyId, setBusyId] = useState('');
  const [rowError, setRowError] = useState({});
  const [toasts, setToasts] = useState([]);
  const [feed, setFeed] = useState('connecting');

  // Keep the newest reload function without reconnecting the stream.
  const reloadRef = useRef(reload);
  useEffect(() => {
    reloadRef.current = reload;
  }, [reload]);

  const showToast = useCallback((text) => {
    const id = `${Date.now()}-${Math.random()}`;
    setToasts((t) => [...t, { id, text }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 7000);
  }, []);

  useEffect(() => {
    const session = getSession();
    if (!session?.token || typeof EventSource === 'undefined') return undefined;
    const url = `${SERVICE_URLS.notifications}/notifications/stream?token=${encodeURIComponent(session.token)}`;
    const source = new EventSource(url);
    let wasDown = false;
    source.onopen = () => {
      setFeed('live');
      if (wasDown) {
        // The feed was down for a while: sign-ups may have arrived meanwhile, so load the list again.
        wasDown = false;
        reloadRef.current();
        showToast('Live alerts are back. The list was refreshed.');
      }
    };
    source.onerror = () => {
      wasDown = true;
      // CONNECTING: the browser is trying again by itself. CLOSED: it gave up (for example the login expired).
      setFeed(source.readyState === EventSource.CLOSED ? 'off' : 'reconnecting');
    };
    source.addEventListener('request.created', (e) => {
      try {
        const r = JSON.parse(e.data).request; // notifications-service wraps the sign-up request
        showToast(`New sign-up request from ${r.name} (${r.role})`);
      } catch {
        showToast('New sign-up request');
      }
      reloadRef.current();
    });
    source.addEventListener('request.resubmitted', (e) => {
      try {
        const r = JSON.parse(e.data).request;
        showToast(`${r.name} corrected a rejected request and sent it again`);
      } catch {
        showToast('A rejected request was sent again');
      }
      reloadRef.current();
    });
    source.addEventListener('request.updated', () => reloadRef.current());
    return () => source.close();
  }, [showToast]);

  async function act(id, run) {
    setBusyId(id);
    setRowError((e) => ({ ...e, [id]: '' }));
    try {
      await run();
      reload();
    } catch (err) {
      setRowError((e) => ({ ...e, [id]: friendlyError(err) }));
    } finally {
      setBusyId('');
    }
  }

  const approve = (r) => {
    const classroom = (classrooms[r.id] || '').trim();
    if (r.role === 'teacher' && !classroom) {
      setRowError((e) => ({ ...e, [r.id]: 'Enter the classroom for this teacher.' }));
      return;
    }
    act(r.id, () =>
      apiFetch('registration', `/registrations/${r.id}/approve`, { method: 'PATCH', body: JSON.stringify({ classroom }) }),
    );
  };
  const reject = (r) => {
    const reason = reasons[r.id] || '';
    if (!reason) {
      setRowError((e) => ({ ...e, [r.id]: 'Choose a reason before rejecting.' }));
      return;
    }
    act(r.id, async () => {
      await apiFetch('registration', `/registrations/${r.id}/reject`, { method: 'PATCH', body: JSON.stringify({ reason }) });
      setReasons((x) => ({ ...x, [r.id]: '' })); // if the person fixes it and sends it again, the admin chooses a fresh reason
    });
  };
  const remove = (r) => act(r.id, () => apiFetch('registration', `/registrations/${r.id}`, { method: 'DELETE' }));

  return (
    <>
      <PageHeader title="Sign-up requests" subtitle="Approve or reject new parents and teachers">
        <span
          className={`pill ${FEED[feed].tone}`}
          role="status"
          title={feed === 'off' ? 'Live alerts stopped. Reload the page to connect again.' : 'Live alerts from the server'}
        >
          {FEED[feed].text}
        </span>
      </PageHeader>

      <div className="toast-stack" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className="toast">{t.text}</div>
        ))}
      </div>

      <Panel tone="plain">
        <div className="filter-chips" role="group" aria-label="Filter requests">
          {TABS.map((t) => (
            <button key={t.key} type="button" className={`day-chip${tab === t.key ? ' active' : ''}`} aria-pressed={tab === t.key} onClick={() => setTab(t.key)}>
              {t.label}
            </button>
          ))}
        </div>
        <AsyncView
          loading={loading}
          error={error}
          onRetry={reload}
          isEmpty={rows.length === 0}
          emptyTitle={tab === 'pending' ? 'No requests waiting' : 'No requests here'}
          emptyText="New sign-up requests appear here as soon as someone sends one."
        >
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr><th>Name</th><th>Email</th><th>Role</th><th>Sent</th><th>Status</th><th>Actions</th></tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td>{r.name}</td>
                    <td>{r.email}</td>
                    <td><span className="pill">{r.role}</span></td>
                    <td suppressHydrationWarning>{new Date(r.createdAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</td>
                    <td>
                      <span className={`pill ${r.status === 'approved' ? 'green' : r.status === 'rejected' ? 'pink' : ''}`}>{r.status}</span>
                      {r.status === 'pending' && r.resubmitCount > 0 ? <span className="pill amber">Sent again</span> : null}
                      {reviewLine(r) ? <span className="review-note" suppressHydrationWarning>{reviewLine(r)}</span> : null}
                      {r.status === 'rejected' && r.rejectionReason ? <span className="review-note">Reason: {r.rejectionReason}</span> : null}
                      {r.status !== 'rejected' && r.resubmitCount > 0 ? (
                        <span className="review-note" suppressHydrationWarning>
                          Corrected and sent again{r.resubmittedAt ? ` on ${formatWhen(r.resubmittedAt)}` : ''}
                          {r.rejectionReason ? `. Earlier rejection: ${r.rejectionReason}` : ''}
                        </span>
                      ) : null}
                    </td>
                    <td>
                      <div className="row-actions">
                        {r.status === 'pending' ? (
                          <>
                            {r.role === 'teacher' ? (
                              <input
                                className="field field-small"
                                aria-label={`Classroom for ${r.name}`}
                                placeholder="Classroom"
                                value={classrooms[r.id] || ''}
                                onChange={(e) => setClassrooms((c) => ({ ...c, [r.id]: e.target.value }))}
                              />
                            ) : null}
                            <button type="button" className="button button-primary button-small" disabled={busyId === r.id} onClick={() => approve(r)}>Approve</button>
                            <select
                              className="field field-small field-reason"
                              aria-label={`Reason to reject ${r.name}`}
                              value={reasons[r.id] || ''}
                              onChange={(e) => setReasons((x) => ({ ...x, [r.id]: e.target.value }))}
                            >
                              <option value="">Reason to reject…</option>
                              {REJECT_REASONS.map((reason) => (
                                <option key={reason} value={reason}>{reason}</option>
                              ))}
                            </select>
                            <button type="button" className="button button-secondary button-small" disabled={busyId === r.id} onClick={() => reject(r)}>Reject</button>
                          </>
                        ) : (
                          <button type="button" className="button button-secondary button-small" disabled={busyId === r.id} onClick={() => remove(r)}>Delete</button>
                        )}
                      </div>
                      {rowError[r.id] ? <p className="form-error">{rowError[r.id]}</p> : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </AsyncView>
      </Panel>
    </>
  );
}
