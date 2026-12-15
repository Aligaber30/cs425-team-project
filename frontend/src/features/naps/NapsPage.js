'use client';

import { useState } from 'react';
import PageHeader from '@/components/ui/PageHeader';
import Panel from '@/components/ui/Panel';
import StatTile from '@/components/ui/StatTile';
import AsyncView from '@/components/ui/AsyncView';
import FormField from '@/components/ui/FormField';
import { apiFetch } from '@/lib/api';
import { useFetch } from '@/lib/useFetch';
import { formatTime, friendlyError, todayYmd } from '@/features/attendance/format';
import { labelOf, NAP_QUALITIES, napLength } from '@/features/day/labels';

// teacher/naps (CSR): put a child to sleep, wake them up, and see today's naps.
// Children come from children-service, naps are saved in naps-service.
export default function NapsPage() {
  const kids = useFetch('children', '/children');
  const naps = useFetch('naps', `/naps?date=${todayYmd()}`);
  const children = Array.isArray(kids.data) ? kids.data : [];
  const rows = Array.isArray(naps.data) ? naps.data : [];
  const sleeping = rows.filter((n) => !n.endedAt);
  const sleepingOf = (childId) => sleeping.find((n) => n.childId === childId);
  const nameOf = (id) => children.find((c) => c._id === id)?.name || 'Unknown child';

  const [quality, setQuality] = useState('restful');
  const [busyId, setBusyId] = useState('');
  const [error, setError] = useState('');

  async function act(childId, run) {
    setBusyId(childId);
    setError('');
    try {
      await run();
      naps.reload();
    } catch (err) {
      setError(friendlyError(err, 'naps-service'));
    } finally {
      setBusyId('');
    }
  }

  const start = (child) => act(child._id, () => apiFetch('naps', '/naps', { method: 'POST', body: JSON.stringify({ childId: child._id }) }));
  const wake = (child, nap) =>
    act(child._id, () => apiFetch('naps', `/naps/${nap._id}/end`, { method: 'PATCH', body: JSON.stringify({ quality }) }));

  return (
    <>
      <PageHeader title="Naps" subtitle="Record when each child falls asleep and wakes up. Parents see it live." />

      <div className="stat-tiles">
        <StatTile value={sleeping.length} label="Sleeping now" />
        <StatTile value={rows.length} label="Naps today" />
        <StatTile value={rows.length - sleeping.length} label="Finished" />
      </div>

      {error ? <p className="form-error-box" role="alert">{error}</p> : null}

      <Panel
        title="Children"
        actions={
          <div className="form-field">
            <label htmlFor="f-quality">How the nap went (when waking)</label>
            <select id="f-quality" className="field" value={quality} onChange={(e) => setQuality(e.target.value)}>
              {NAP_QUALITIES.map((q) => (
                <option key={q.value} value={q.value}>
                  {q.label}
                </option>
              ))}
            </select>
          </div>
        }
      >
        <AsyncView
          loading={kids.loading}
          error={kids.error ? friendlyError({ message: kids.error }, 'children-service') : ''}
          onRetry={kids.reload}
          isEmpty={children.length === 0}
          emptyTitle="No children yet"
          emptyText="An admin adds children first, then you can record their naps."
        >
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Child</th>
                  <th>Class</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {children.map((c) => {
                  const nap = sleepingOf(c._id);
                  return (
                    <tr key={c._id}>
                      <td>{c.name}</td>
                      <td>{c.classroom}</td>
                      <td>
                        {nap ? (
                          <span className="pill green">
                            Asleep since {formatTime(nap.startedAt)} ({napLength(nap.startedAt)})
                          </span>
                        ) : (
                          <span className="pill">Awake</span>
                        )}
                      </td>
                      <td>
                        {nap ? (
                          <button type="button" className="button button-primary button-small" disabled={busyId === c._id} onClick={() => wake(c, nap)}>
                            Wake up
                          </button>
                        ) : (
                          <button type="button" className="button button-secondary button-small" disabled={busyId === c._id} onClick={() => start(c)}>
                            Start nap
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </AsyncView>
      </Panel>

      <Panel title="Today's naps">
        <AsyncView
          loading={naps.loading}
          error={naps.error ? friendlyError({ message: naps.error }, 'naps-service') : ''}
          onRetry={naps.reload}
          isEmpty={rows.length === 0}
          emptyTitle="No naps today"
          emptyText="Press Start nap next to a child and it shows up here."
        >
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Child</th>
                  <th>Fell asleep</th>
                  <th>Woke up</th>
                  <th>Length</th>
                  <th>Quality</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((n) => (
                  <tr key={n._id}>
                    <td>{nameOf(n.childId)}</td>
                    <td>{formatTime(n.startedAt)}</td>
                    <td>{formatTime(n.endedAt)}</td>
                    <td>{napLength(n.startedAt, n.endedAt)}</td>
                    <td>{n.quality ? labelOf(NAP_QUALITIES, n.quality) : '—'}</td>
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
