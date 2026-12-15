'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import FormField from '@/components/ui/FormField';
import { apiFetch } from '@/lib/api';
import { setSession } from '@/lib/auth';
import { friendlyError } from './errors';

// Log in with email and password (auth-service). On success the token is kept in the
// browser (see lib/auth.js) and the user lands on their own area: /parent, /teacher or /admin.
export default function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);

  async function onSubmit(e) {
    e.preventDefault();
    const found = {};
    if (!email.trim()) found.email = 'Enter your email.';
    if (!password) found.password = 'Enter your password.';
    setErrors(found);
    setFormError('');
    if (Object.keys(found).length) return;

    setBusy(true);
    try {
      const res = await apiFetch('auth', '/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim(), password }),
      });
      await setSession({ token: res.token, userId: res.user.id, userRole: res.user.role, userName: res.user.name });
      router.push(`/${res.user.role}`);
    } catch (err) {
      setFormError(friendlyError(err));
      setBusy(false);
    }
  }

  return (
    <div className="auth-page">
      <form className="form-card" onSubmit={onSubmit} noValidate>
        <h1 className="form-title">Log in</h1>
        <p className="form-lead">Welcome back. Log in to see your child's day.</p>
        {formError ? <p className="form-error-box" role="alert">{formError}</p> : null}
        <FormField label="Email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} error={errors.email} />
        <FormField label="Password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} error={errors.password} />
        <button type="submit" className="button button-primary" disabled={busy}>
          {busy ? 'Logging in…' : 'Log in'}
        </button>
        <p className="form-foot">
          New here? <Link href="/signup">Request an account</Link>
        </p>
        <p className="form-foot">
          Request rejected? <Link href="/resubmit">See why and resubmit</Link>
        </p>
      </form>
    </div>
  );
}
