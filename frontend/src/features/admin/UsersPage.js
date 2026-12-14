'use client';

import { useState } from 'react';
import PageHeader from '@/components/ui/PageHeader';
import Panel from '@/components/ui/Panel';
import AsyncView from '@/components/ui/AsyncView';
import FormField from '@/components/ui/FormField';
import { apiFetch } from '@/lib/api';
import { getSession } from '@/lib/auth';
import { useFetch } from '@/lib/useFetch';
import { friendlyError } from '@/features/auth/errors';

const ROLES = ['all', 'parent', 'teacher', 'admin'];
const EMPTY = { name: '', email: '', password: '', role: 'parent', classroom: '' };

// Admin: every account in the nursery. Add accounts (including other admins) and remove them.
export default function UsersPage() {
  const [role, setRole] = useState('all');
  const { data, loading, error, reload } = useFetch('users', role === 'all' ? '/users' : `/users?role=${role}`);
  const rows = Array.isArray(data) ? data : [];
  const myId = getSession()?.userId;

  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmId, setConfirmId] = useState('');
  const [actionError, setActionError] = useState('');

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  async function create(e) {
    e.preventDefault();
    const found = {};
    if (!form.name.trim()) found.name = 'Enter a name.';
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) found.email = 'Enter a valid email.';
    if (form.password.length < 8) found.password = 'Use at least 8 characters.';
    setErrors(found);
    setFormError('');
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      const body = { ...form, name: form.name.trim(), email: form.email.trim() };
      if (body.role !== 'teacher') delete body.classroom;
      await apiFetch('users', '/users', { method: 'POST', body: JSON.stringify(body) });
      setForm(EMPTY);
      setAdding(false);
      reload();
    } catch (err) {
      setFormError(friendlyError(err));
    } finally {
      setBusy(false);
    }
  }

  async function remove(id) {
    setActionError('');
    try {
      await apiFetch('users', `/users/${id}`, { method: 'DELETE' });
      setConfirmId('');
      reload();
    } catch (err) {
      setActionError(friendlyError(err));
    }
  }

  return (
    <>
      <PageHeader title="Users" subtitle="Parents, teachers and admins">
        <button type="button" className="button button-primary button-small" onClick={() => setAdding((a) => !a)}>
          {adding ? 'Close' : 'Add user'}
        </button>
      </PageHeader>

      {adding ? (
        <Panel title="New user" tone="plain">
          <form className="inline-form" onSubmit={create} noValidate>
            {formError ? <p className="form-error-box" role="alert">{formError}</p> : null}
            <FormField label="Full name" value={form.name} onChange={set('name')} error={errors.name} />
            <FormField label="Email" type="email" value={form.email} onChange={set('email')} error={errors.email} />
            <FormField label="Password" type="password" autoComplete="new-password" value={form.password} onChange={set('password')} error={errors.password} />
            <FormField label="Role" as="select" value={form.role} onChange={set('role')}>
              <option value="parent">Parent</option>
              <option value="teacher">Teacher</option>
              <option value="admin">Admin</option>
            </FormField>
            {form.role === 'teacher' ? <FormField label="Classroom" value={form.classroom} onChange={set('classroom')} /> : null}
            <div><button type="submit" className="button button-primary" disabled={busy}>{busy ? 'Saving…' : 'Create user'}</button></div>
          </form>
        </Panel>
      ) : null}

      <Panel tone="plain">
        <div className="filter-chips" role="group" aria-label="Filter by role">
          {ROLES.map((r) => (
            <button key={r} type="button" className={`day-chip${role === r ? ' active' : ''}`} aria-pressed={role === r} onClick={() => setRole(r)}>
              {r === 'all' ? 'Everyone' : `${r[0].toUpperCase()}${r.slice(1)}s`}
            </button>
          ))}
        </div>
        {actionError ? <p className="form-error-box" role="alert">{actionError}</p> : null}
        <AsyncView
          loading={loading}
          error={error}
          onRetry={reload}
          isEmpty={rows.length === 0}
          emptyTitle="No users here"
          emptyText="Approve a sign-up request or add a user to see them here."
        >
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr><th>Name</th><th>Email</th><th>Role</th><th>Classroom</th><th>Actions</th></tr>
              </thead>
              <tbody>
                {rows.map((u) => (
                  <tr key={u.id}>
                    <td>{u.name}</td>
                    <td>{u.email}</td>
                    <td><span className="pill">{u.role}</span></td>
                    <td>{u.classroom || '—'}</td>
                    <td>
                      {u.id === myId ? (
                        <span className="pill green">You</span>
                      ) : confirmId === u.id ? (
                        <div className="row-actions">
                          <button type="button" className="button button-primary button-small" onClick={() => remove(u.id)}>Yes, delete</button>
                          <button type="button" className="button button-secondary button-small" onClick={() => setConfirmId('')}>Cancel</button>
                        </div>
                      ) : (
                        <button type="button" className="button button-secondary button-small" onClick={() => setConfirmId(u.id)}>Delete</button>
                      )}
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
