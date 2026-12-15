'use client';

import { useState } from 'react';
import { apiFetch } from '@/lib/api';
import { friendlyError } from '@/features/attendance/format';

// "Delete", then "Yes, delete" or "Keep", the same steps as on the admin's Children page.
export default function ConfirmDelete({ service, path, onDeleted }) {
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function remove() {
    setBusy(true);
    setError('');
    try {
      await apiFetch(service, path, { method: 'DELETE' });
      onDeleted();
    } catch (err) {
      setError(friendlyError(err, `${service}-service`));
      setBusy(false);
    }
  }

  if (!asking) {
    return (
      <button type="button" className="button button-secondary button-small" onClick={() => setAsking(true)}>
        Delete
      </button>
    );
  }
  return (
    <>
      <button type="button" className="button button-primary button-small" disabled={busy} onClick={remove}>
        Yes, delete
      </button>
      <button type="button" className="button button-secondary button-small" onClick={() => setAsking(false)}>
        Keep
      </button>
      {error ? <span className="form-error">{error}</span> : null}
    </>
  );
}
