'use client';

import Link from 'next/link';
import { useState } from 'react';
import FormField from '@/components/ui/FormField';
import { apiFetch } from '@/lib/api';
import { friendlyError } from './errors';

// Three steps on one page:
//   1. "Check my request": email + the password chosen at sign-up (so a stranger cannot read the reason)
//   2. if it was rejected: the reason and a form with the details to correct
//   3. "Request sent again": the request is back in the admins' list
export default function ResubmitForm() {
  const [step, setStep] = useState('check'); // check | fix | waiting | approved | sent
  const [login, setLogin] = useState({ email: '', password: '' });
  const [found, setFound] = useState(null);
  const [form, setForm] = useState({ name: '', email: '', role: 'parent', newPassword: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);

  const setLoginField = (key) => (e) => setLogin((l) => ({ ...l, [key]: e.target.value }));
  const setField = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  async function check(e) {
    e.preventDefault();
    const problems = {};
    if (!login.email.trim()) problems.email = 'Enter the email you signed up with.';
    if (!login.password) problems.password = 'Enter the password you chose when you signed up.';
    setErrors(problems);
    setFormError('');
    if (Object.keys(problems).length) return;

    setBusy(true);
    try {
      const res = await apiFetch('registration', '/registrations/status', {
        method: 'POST',
        body: JSON.stringify({ email: login.email.trim(), password: login.password }),
      });
      setFound(res);
      if (res.status === 'rejected') {
        setForm({ name: res.name, email: res.email, role: res.role, newPassword: '' });
        setStep('fix');
      } else {
        setStep(res.status === 'approved' ? 'approved' : 'waiting');
      }
    } catch (err) {
      setFormError(friendlyError(err));
    } finally {
      setBusy(false);
    }
  }

  async function resubmit(e) {
    e.preventDefault();
    const problems = {};
    if (!form.name.trim()) problems.name = 'Enter your name.';
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) problems.email = 'Enter a valid email.';
    if (form.newPassword && form.newPassword.length < 8) problems.newPassword = 'Use at least 8 characters, or leave it empty to keep your password.';
    setErrors(problems);
    setFormError('');
    if (Object.keys(problems).length) return;

    setBusy(true);
    try {
      const body = { email: found.email, password: login.password, name: form.name.trim(), role: form.role };
      if (form.email.trim().toLowerCase() !== found.email) body.newEmail = form.email.trim();
      if (form.newPassword) body.newPassword = form.newPassword;
      await apiFetch('registration', '/registrations/resubmit', { method: 'POST', body: JSON.stringify(body) });
      setStep('sent');
    } catch (err) {
      setFormError(friendlyError(err));
    } finally {
      setBusy(false);
    }
  }

  if (step === 'sent') {
    return (
      <div className="auth-page">
        <div className="form-card">
          <h1 className="form-title">Request sent again</h1>
          <p className="form-success-box" role="status">
            An administrator will review your corrected request. You can log in as soon as it is approved.
          </p>
          <Link href="/login" className="button button-secondary">Back to log in</Link>
        </div>
      </div>
    );
  }

  if (step === 'waiting' || step === 'approved') {
    return (
      <div className="auth-page">
        <div className="form-card">
          <h1 className="form-title">{step === 'approved' ? 'Your account is ready' : 'Your request is waiting'}</h1>
          <p className="form-success-box" role="status">
            {step === 'approved'
              ? 'An administrator approved your request. You can log in now.'
              : 'An administrator has not reviewed your request yet. There is nothing to fix.'}
          </p>
          <Link href="/login" className="button button-secondary">Back to log in</Link>
        </div>
      </div>
    );
  }

  if (step === 'fix') {
    return (
      <div className="auth-page">
        <form className="form-card" onSubmit={resubmit} noValidate>
          <h1 className="form-title">Fix your request</h1>
          <div className="reason-box" role="status">
            <strong>Why it was rejected</strong>
            {found.rejectionReason || 'The administrator did not give a reason. Please check your details.'}
          </div>
          {formError ? <p className="form-error-box" role="alert">{formError}</p> : null}
          <FormField label="Full name" autoComplete="name" value={form.name} onChange={setField('name')} error={errors.name} />
          <FormField label="Email" type="email" autoComplete="email" value={form.email} onChange={setField('email')} error={errors.email} />
          <FormField label="I am a" as="select" value={form.role} onChange={setField('role')}>
            <option value="parent">Parent</option>
            <option value="teacher">Teacher</option>
          </FormField>
          <FormField
            label="New password (optional)"
            type="password"
            autoComplete="new-password"
            value={form.newPassword}
            onChange={setField('newPassword')}
            error={errors.newPassword}
          />
          <button type="submit" className="button button-primary" disabled={busy}>
            {busy ? 'Sending…' : 'Send request again'}
          </button>
          <p className="form-foot">
            <Link href="/login">Back to log in</Link>
          </p>
        </form>
      </div>
    );
  }

  return (
    <div className="auth-page">
      <form className="form-card" onSubmit={check} noValidate>
        <h1 className="form-title">See why and resubmit</h1>
        <p className="form-lead">Rejected? Enter the email and password you signed up with to see the reason and correct your request.</p>
        {formError ? <p className="form-error-box" role="alert">{formError}</p> : null}
        <FormField label="Email" type="email" autoComplete="email" value={login.email} onChange={setLoginField('email')} error={errors.email} />
        <FormField label="Password" type="password" autoComplete="current-password" value={login.password} onChange={setLoginField('password')} error={errors.password} />
        <button type="submit" className="button button-primary" disabled={busy}>
          {busy ? 'Checking…' : 'Check my request'}
        </button>
        <p className="form-foot">
          <Link href="/login">Back to log in</Link>
        </p>
      </form>
    </div>
  );
}
