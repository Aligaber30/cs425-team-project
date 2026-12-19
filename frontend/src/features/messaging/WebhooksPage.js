'use client';

import { useEffect, useState } from 'react';
import PageHeader from '@/components/ui/PageHeader';
import Panel from '@/components/ui/Panel';
import AsyncView from '@/components/ui/AsyncView';
import FormField from '@/components/ui/FormField';
import { apiFetch } from '@/lib/api';
import { useFetch } from '@/lib/useFetch';
import { friendlyError } from './format';
import styles from './webhooks.module.css';

const EVENTS = [
  { value: 'message.created', label: 'A message is sent' },
  { value: 'conversation.read', label: 'A conversation is read' },
];
const REFRESH_MS = 3000;
const EMPTY = { url: '', description: '', secret: '', events: EVENTS.map((e) => e.value) };

const time = (value) => (value ? new Date(value).toLocaleTimeString('en-GB') : '');

// admin/webhooks (CSR): who messaging-service tells about chat events, and how each delivery went.
// messaging-service signs every POST (HMAC-SHA256) and tries a failed one again after 5 s, 30 s and 2 min.
export default function WebhooksPage() {
  const list = useFetch('messaging', '/messages/webhooks');
  const hooks = Array.isArray(list.data) ? list.data : [];
  const [openId, setOpenId] = useState('');
  const [notice, setNotice] = useState('');
  const [failure, setFailure] = useState('');
  const [newSecret, setNewSecret] = useState(null); // { url, secret } right after adding one

  async function act(request, done) {
    setFailure('');
    setNotice('');
    try {
      await request();
      setNotice(done);
      list.reload();
    } catch (err) {
      setFailure(friendlyError(err));
    }
  }

  const toggle = (h) =>
    act(
      () => apiFetch('messaging', `/messages/webhooks/${h._id}`, { method: 'PATCH', body: JSON.stringify({ active: !h.active }) }),
      h.active ? 'Switched off. No new events are sent, and waiting retries stop.' : 'Switched on.',
    );
  const ping = (h) => {
    setOpenId(h._id);
    act(() => apiFetch('messaging', `/messages/webhooks/${h._id}/ping`, { method: 'POST' }), 'Test sent. Watch it in the deliveries below.');
  };
  const remove = (h) => {
    if (!window.confirm(`Delete the webhook to ${h.url}? Its deliveries log is deleted too.`)) return;
    act(() => apiFetch('messaging', `/messages/webhooks/${h._id}`, { method: 'DELETE' }), 'Webhook deleted.');
  };

  return (
    <>
      <PageHeader
        title="Webhooks"
        subtitle="Services that messaging-service tells about chat events. Each event is signed, and tried again when the service does not answer."
      />

      {notice ? <p className={`form-success-box ${styles.message}`} role="status">{notice}</p> : null}
      {failure ? <p className={`form-error-box ${styles.message}`} role="alert">{failure}</p> : null}
      {newSecret ? (
        <div className={styles.secretBox} role="status">
          <p>
            <strong>Copy this secret now.</strong> It is not shown again. The service at {newSecret.url} needs it to check
            the signatures (for reports-service: <code>MESSAGING_WEBHOOK_SECRET</code> in its .env).
          </p>
          <code className={styles.secret}>{newSecret.secret}</code>
          <button type="button" className="button button-secondary button-small" onClick={() => setNewSecret(null)}>
            I have copied it
          </button>
        </div>
      ) : null}

      <Panel title="Webhooks">
        <AsyncView
          loading={list.loading && !list.data}
          error={list.error ? friendlyError({ message: list.error }) : ''}
          onRetry={list.reload}
          isEmpty={hooks.length === 0}
          emptyTitle="No webhooks yet"
          emptyText="Add one below, for example reports-service at http://localhost:4008/webhooks/messaging."
        >
          <ul className={styles.hooks}>
            {hooks.map((h) => (
              <li key={h._id} className={styles.hook}>
                <div className={styles.hookHead}>
                  <div className={styles.hookText}>
                    <p className={styles.url}>{h.url}</p>
                    {h.description ? <p className={styles.muted}>{h.description}</p> : null}
                  </div>
                  <span className={h.active ? 'pill green' : 'pill'}>{h.active ? 'On' : 'Off'}</span>
                </div>
                <div className="chip-row">
                  {h.events.map((e) => (
                    <span key={e} className="chip">{e}</span>
                  ))}
                  <span className="chip">Secret {h.secretHint}</span>
                </div>
                <div className={styles.actions}>
                  <button
                    type="button"
                    className="button button-secondary button-small"
                    aria-expanded={openId === h._id}
                    onClick={() => setOpenId(openId === h._id ? '' : h._id)}
                  >
                    {openId === h._id ? 'Hide deliveries' : 'Deliveries'}
                  </button>
                  <button type="button" className="button button-secondary button-small" onClick={() => ping(h)} disabled={!h.active}>
                    Send a test
                  </button>
                  <button type="button" className="button button-secondary button-small" onClick={() => toggle(h)}>
                    {h.active ? 'Switch off' : 'Switch on'}
                  </button>
                  <button type="button" className={`button button-secondary button-small ${styles.danger}`} onClick={() => remove(h)}>
                    Delete
                  </button>
                </div>
                {openId === h._id ? <Deliveries hookId={h._id} onError={setFailure} /> : null}
              </li>
            ))}
          </ul>
        </AsyncView>
      </Panel>

      <AddWebhook
        onAdded={(made) => {
          setNewSecret({ url: made.url, secret: made.secret });
          setNotice('');
          list.reload();
        }}
      />
    </>
  );
}

// The deliveries log of one webhook. It reloads itself every few seconds while it is open.
function Deliveries({ hookId, onError }) {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let current = true;
    const load = () =>
      apiFetch('messaging', `/messages/webhooks/${hookId}/deliveries?limit=15`)
        .then((data) => {
          if (!current) return;
          setRows(data);
          setError('');
        })
        .catch((err) => current && setError(friendlyError(err)));
    load();
    const timer = setInterval(load, REFRESH_MS);
    return () => {
      current = false;
      clearInterval(timer);
    };
  }, [hookId, version]);

  async function redeliver(d) {
    try {
      await apiFetch('messaging', `/messages/webhooks/deliveries/${d._id}/redeliver`, { method: 'POST' });
      setVersion((v) => v + 1);
    } catch (err) {
      onError(friendlyError(err));
    }
  }

  if (error) return <p className="form-error-box">{error}</p>;
  if (!rows) return <p className={styles.muted}>Loading deliveries…</p>;
  if (rows.length === 0) return <p className={styles.muted}>Nothing sent yet. Send a chat message or press “Send a test”.</p>;

  return (
    <div className="table-wrap">
      <p className={styles.muted} aria-live="polite">
        Refreshes every {REFRESH_MS / 1000} seconds.
      </p>
      <table className="table">
        <thead>
          <tr>
            <th>Event</th>
            <th>Status</th>
            <th>Tries</th>
            <th>Last answer</th>
            <th>Sent</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {rows.map((d) => {
            const last = d.log[d.log.length - 1];
            return (
              <tr key={d._id}>
                <td>
                  <strong>{d.event}</strong>
                  <br />
                  <code className={styles.eventId}>{d.eventId}</code>
                </td>
                <td>
                  <Status delivery={d} />
                </td>
                <td>
                  <ul className={styles.tries}>
                    {/* Numbered in order; "Send again" starts a new round of tries, marked as such. */}
                    {d.log.map((l, i) => (
                      <li key={i}>
                        {i + 1}. {time(l.at)} {l.ok ? `${l.statusCode} OK` : l.error} ({l.ms} ms)
                        {i > 0 && l.attempt === 1 ? ' — sent again' : ''}
                      </li>
                    ))}
                  </ul>
                </td>
                <td className={styles.answer}>{last?.response || (last ? '—' : '')}</td>
                <td>{time(d.createdAt)}</td>
                <td>
                  {d.status === 'failed' ? (
                    <button type="button" className="button button-secondary button-small" onClick={() => redeliver(d)}>
                      Send again
                    </button>
                  ) : null}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function Status({ delivery }) {
  if (delivery.status === 'delivered') return <span className="pill green">Delivered</span>;
  if (delivery.status === 'failed') return <span className="pill pink">Failed</span>;
  if (delivery.attempts === 0) return <span className="pill">Sending</span>;
  return (
    <>
      <span className="pill amber">Retrying</span>
      <br />
      <span className={styles.muted}>next try at {time(delivery.nextAttemptAt)}</span>
    </>
  );
}

function AddWebhook({ onAdded }) {
  const [values, setValues] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [failure, setFailure] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (key) => (e) => setValues((v) => ({ ...v, [key]: e.target.value }));
  const toggleEvent = (value) =>
    setValues((v) => ({ ...v, events: v.events.includes(value) ? v.events.filter((x) => x !== value) : [...v.events, value] }));

  async function submit(e) {
    e.preventDefault();
    const found = {};
    if (!/^https?:\/\/\S+$/.test(values.url.trim())) found.url = 'Write a full address starting with http:// or https://';
    if (values.events.length === 0) found.events = 'Choose at least one event.';
    if (values.secret && values.secret.length < 16) found.secret = 'The secret must be at least 16 characters, or leave it empty.';
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    setBusy(true);
    setFailure('');
    try {
      const made = await apiFetch('messaging', '/messages/webhooks', {
        method: 'POST',
        body: JSON.stringify({
          url: values.url.trim(),
          events: values.events,
          description: values.description.trim() || undefined,
          secret: values.secret || undefined,
        }),
      });
      setValues(EMPTY);
      onAdded(made);
    } catch (err) {
      setFailure(friendlyError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Panel title="Add a webhook">
      <form className={styles.form} onSubmit={submit} noValidate>
        <FormField label="Address (URL)" value={values.url} onChange={set('url')} error={errors.url} placeholder="http://localhost:4008/webhooks/messaging" />
        <FormField label="Note (optional)" value={values.description} onChange={set('description')} maxLength={200} placeholder="reports-service: message activity" />
        <fieldset className={styles.events}>
          <legend>Send these events</legend>
          {EVENTS.map((ev) => (
            <label key={ev.value} className={styles.check}>
              <input type="checkbox" checked={values.events.includes(ev.value)} onChange={() => toggleEvent(ev.value)} />
              {ev.label} <code>{ev.value}</code>
            </label>
          ))}
          {errors.events ? <p className="form-error">{errors.events}</p> : null}
        </fieldset>
        <FormField
          label="Secret (optional)"
          value={values.secret}
          onChange={set('secret')}
          error={errors.secret}
          placeholder="Leave empty and a strong one is made for you"
        />
        {failure ? <p className="form-error-box" role="alert">{failure}</p> : null}
        <div className={styles.actions}>
          <button type="submit" className="button button-primary button-small" disabled={busy}>
            {busy ? 'Adding…' : 'Add webhook'}
          </button>
        </div>
      </form>
    </Panel>
  );
}
