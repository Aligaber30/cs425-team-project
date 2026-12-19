'use client';

import { useState } from 'react';
import Link from 'next/link';
import PageHeader from '@/components/ui/PageHeader';
import Panel from '@/components/ui/Panel';
import AsyncView from '@/components/ui/AsyncView';
import FormField from '@/components/ui/FormField';
import { apiFetch } from '@/lib/api';
import { useFetch } from '@/lib/useFetch';
import { BODY_MAX_LENGTH, cairoDate, friendlyError, TITLE_MAX_LENGTH } from './format';
import styles from './announcements.module.css';

const EMPTY = { title: '', body: '', pinned: false };

// admin/announcements (CSR): the admin writes, edits, pins and deletes the nursery's news.
// The public Announcements page (ISR) shows the changes the next time it is rebuilt, within a minute.
export default function AdminAnnouncementsPage() {
  const list = useFetch('reports', '/announcements?limit=50');
  const rows = Array.isArray(list.data) ? list.data : [];

  const [editing, setEditing] = useState(null); // the announcement being edited, or null for a new one
  const [values, setValues] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [failure, setFailure] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (key) => (e) => {
    const value = key === 'pinned' ? e.target.checked : e.target.value;
    setValues((v) => ({ ...v, [key]: value }));
    if (errors[key] && String(value).trim()) setErrors((x) => ({ ...x, [key]: undefined }));
  };

  function startEdit(a) {
    setEditing(a);
    setValues({ title: a.title, body: a.body, pinned: a.pinned });
    setErrors({});
    setFailure('');
    setNotice('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function reset() {
    setEditing(null);
    setValues(EMPTY);
    setErrors({});
    setFailure('');
  }

  async function submit(e) {
    e.preventDefault();
    const found = {};
    if (values.title.trim().length < 3) found.title = 'Write a title of at least 3 characters.';
    if (!values.body.trim()) found.body = 'Write the announcement.';
    setErrors(found);
    setNotice('');
    if (Object.keys(found).length > 0) return;
    setBusy(true);
    setFailure('');
    try {
      const body = JSON.stringify({ title: values.title.trim(), body: values.body.trim(), pinned: values.pinned });
      if (editing) await apiFetch('reports', `/announcements/${editing._id}`, { method: 'PATCH', body });
      else await apiFetch('reports', '/announcements', { method: 'POST', body });
      setNotice(`${editing ? 'Saved' : 'Published'}. The public page shows it within a minute.`);
      reset();
      list.reload();
    } catch (err) {
      setFailure(friendlyError(err));
    } finally {
      setBusy(false);
    }
  }

  async function act(a, request, done) {
    setFailure('');
    setNotice('');
    try {
      await request();
      setNotice(done);
      if (editing?._id === a._id) reset();
      list.reload();
    } catch (err) {
      setFailure(friendlyError(err));
    }
  }

  const togglePin = (a) =>
    act(
      a,
      () => apiFetch('reports', `/announcements/${a._id}`, { method: 'PATCH', body: JSON.stringify({ pinned: !a.pinned }) }),
      a.pinned ? `"${a.title}" is no longer pinned.` : `"${a.title}" is pinned to the top.`,
    );

  const remove = (a) => {
    if (!window.confirm(`Delete "${a.title}"? Families will not see it any more.`)) return;
    act(a, () => apiFetch('reports', `/announcements/${a._id}`, { method: 'DELETE' }), `"${a.title}" was deleted.`);
  };

  return (
    <>
      <PageHeader title="Announcements" subtitle="News for every family. The public page shows changes within a minute.">
        <Link className="button button-secondary button-small" href="/announcements">
          Open the public page
        </Link>
      </PageHeader>

      {notice ? (
        <p className={`form-success-box ${styles.message}`} role="status">
          {notice}
        </p>
      ) : null}
      {failure ? (
        <p className={`form-error-box ${styles.message}`} role="alert">
          {failure}
        </p>
      ) : null}

      <Panel title={editing ? 'Edit announcement' : 'New announcement'}>
        <form className={styles.form} onSubmit={submit} noValidate>
          <FormField label="Title" value={values.title} onChange={set('title')} error={errors.title} maxLength={TITLE_MAX_LENGTH} />
          <FormField
            label="Announcement"
            as="textarea"
            rows={5}
            value={values.body}
            onChange={set('body')}
            error={errors.body}
            maxLength={BODY_MAX_LENGTH}
          />
          <p className={styles.counter}>
            {values.body.length}/{BODY_MAX_LENGTH}
          </p>
          <label className={styles.check}>
            <input type="checkbox" checked={values.pinned} onChange={set('pinned')} />
            Pin to the top of the list
          </label>
          <div className={styles.actions}>
            <button type="submit" className="button button-primary button-small" disabled={busy}>
              {busy ? 'Saving…' : editing ? 'Save changes' : 'Publish'}
            </button>
            {editing ? (
              <button type="button" className="button button-secondary button-small" onClick={reset} disabled={busy}>
                Cancel
              </button>
            ) : null}
          </div>
        </form>
      </Panel>

      <Panel title="Published">
        <AsyncView
          loading={list.loading && !list.data}
          error={list.error ? friendlyError({ message: list.error }) : ''}
          onRetry={list.reload}
          isEmpty={rows.length === 0}
          emptyTitle="Nothing published yet"
          emptyText="The first announcement you publish shows up here and on the public page."
        >
          <ul className={styles.adminList}>
            {rows.map((a) => (
              <li key={a._id} className={styles.adminItem}>
                <div className={styles.head}>
                  <h3>{a.title}</h3>
                  {a.pinned ? <span className="pill amber">Pinned</span> : null}
                </div>
                <p className={styles.date}>
                  {cairoDate(a.createdAt)} · by {a.authorName}
                </p>
                <p className={styles.preview}>{a.body}</p>
                <div className={styles.actions}>
                  <button type="button" className="button button-secondary button-small" onClick={() => startEdit(a)}>
                    Edit
                  </button>
                  <button type="button" className="button button-secondary button-small" onClick={() => togglePin(a)}>
                    {a.pinned ? 'Unpin' : 'Pin'}
                  </button>
                  <button type="button" className={`button button-secondary button-small ${styles.danger}`} onClick={() => remove(a)}>
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </AsyncView>
      </Panel>
    </>
  );
}
