'use client';

import { useState } from 'react';
import Link from 'next/link';
import FormField from '@/components/ui/FormField';
import { apiFetch } from '@/lib/api';
import { friendlyError } from './errors';

// Parents and teachers ask for an account. An admin has to approve it before they can log in.
export default function SignupForm() {
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'parent' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  async function onSubmit(e) {
    e.preventDefault();
    const found = {};
    if (!form.name.trim()) found.name = 'Enter your name.';
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) found.email = 'Enter a valid email.';
    if (form.password.length < 8) found.password = 'Use at least 8 characters.';
    setErrors(found);
    setFormError('');
    if (Object.keys(found).length) return;

    setBusy(true);
    try {
      await apiFetch('registration', '/registrations', {
        method: 'POST',
        body: JSON.stringify({ ...form, name: form.name.trim(), email: form.email.trim() }),
      });
      setSent(true);
    } catch (err) {
      setFormError(friendlyError(err));
    } finally {
      setBusy(false);
    }
  }

  if (sent) {
    return (
      <div className="auth-page">
        <div className="form-card">
          <h1 className="form-title">Request sent</h1>
          <p className="form-success-box" role="status">
            An administrator will review your request. You can log in as soon as it is approved.
          </p>
          <Link href="/login" className="button button-secondary">Back to log in</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="auth-page">
      <form className="form-card" onSubmit={onSubmit} noValidate>
        <h1 className="form-title">Request an account</h1>
        <p className="form-lead">Parents and teachers sign up here. An administrator approves each account.</p>
        {formError ? <p className="form-error-box" role="alert">{formError}</p> : null}
        <FormField label="Full name" autoComplete="name" value={form.name} onChange={set('name')} error={errors.name} />
        <FormField label="Email" type="email" autoComplete="email" value={form.email} onChange={set('email')} error={errors.email} />
        <FormField label="Password" type="password" autoComplete="new-password" value={form.password} onChange={set('password')} error={errors.password} />
        <FormField label="I am a" as="select" value={form.role} onChange={set('role')}>
          <option value="parent">Parent</option>
          <option value="teacher">Teacher</option>
        </FormField>
        <button type="submit" className="button button-primary" disabled={busy}>
          {busy ? 'Sending…' : 'Send request'}
        </button>
        <p className="form-foot">
          Already approved? <Link href="/login">Log in</Link>
        </p>
      </form>
    </div>
  );
}
