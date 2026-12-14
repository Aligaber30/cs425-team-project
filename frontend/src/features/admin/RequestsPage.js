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

const TABS = [
  { key: 'pending', label: 'Waiting' },
  { key: 'approved', label: 'Approved' },
  { key: 'rejected', label: 'Rejected' },
  { key: 'all', label: 'All' },
];

// Admin: review sign-up requests. A live alert (Server-Sent Events from registration-service)
// pops up the moment someone requests an account, and the list refreshes by itself.
// `initialRows` comes from the server (SSR) for the first tab, so the table is in the page already.
export default function RequestsPage({ initialRows = null }) {
  const [tab, setTab] = useState('pending');
  const { data, loading, error, reload } = useFetch('registration', tab === 'all' ? '/registrations' : `/registrations?status=${tab}`, {
    initialData: initialRows,
  });
  const rows = Array.isArray(data) ? data : [];

  const [classrooms, setClassrooms] = useState({});
  const [busyId, setBusyId] = useState('');
  const [rowError, setRowError] = useState({});
  const [toasts, setToasts] = useState([]);
  const [live, setLive] = useState(false);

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
    const url = `${SERVICE_URLS.registration}/registrations/stream?token=${encodeURIComponent(session.token)}`;
    const source = new EventSource(url);
    source.onopen = () => setLive(true);
    source.onerror = () => setLive(false); // the browser reconnects by itself
    source.addEventListener('request.created', (e) => {
      try {
        const r = JSON.parse(e.data);
        showToast(`New sign-up request from ${r.name} (${r.role})`);
      } catch {
        showToast('New sign-up request');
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
  const reject = (r) => act(r.id, () => apiFetch('registration', `/registrations/${r.id}/reject`, { method: 'PATCH' }));
  const remove = (r) => act(r.id, () => apiFetch('registration', `/registrations/${r.id}`, { method: 'DELETE' }));

  return (
    <>
      <PageHeader title="Sign-up requests" subtitle="Approve or reject new parents and teachers">
        <span className={`pill ${live ? 'green' : ''}`} title="Live alerts from the server">
          {live ? 'Live alerts on' : 'Live alerts off'}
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
                    <td>{new Date(r.createdAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</td>
                    <td><span className={`pill ${r.status === 'approved' ? 'green' : r.status === 'rejected' ? 'pink' : ''}`}>{r.status}</span></td>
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
