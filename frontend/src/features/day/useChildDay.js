'use client';

import { useCallback, useRef, useState } from 'react';
import { apiFetch } from '@/lib/api';
import { todayYmd } from '@/features/attendance/format';
import { usePolling } from './usePolling';

// How often the page asks "anything new?". A change the teacher saves right after one answer waits
// for the next one, so the longest wait is this interval plus the time of the request. 4 seconds keeps
// that under the 5 seconds the parent is promised.
export const POLL_MS = 4000;

// Merges what the services sent into the list we already have:
//   a new or changed record replaces its old version (matched by _id, so nothing is shown twice),
//   a deleted record (deletedAt is set) is removed.
function merge(old, incoming) {
  if (incoming.length === 0) return old;
  const byId = new Map(old.map((r) => [r._id, r]));
  incoming.forEach((r) => (r.deletedAt ? byId.delete(r._id) : byId.set(r._id, r)));
  return [...byId.values()];
}

// The newest "updatedAt" among records, as the cursor for the next question: "what changed after this?".
const newest = (list, from = '') => list.reduce((max, r) => (r.updatedAt > max ? r.updatedAt : max), from);

// Today's meals and naps of ONE child, kept up to date by SHORT POLLING.
// The first call loads the whole day. Every call after that sends ?since=<cursor>, so the services
// answer with only what is new, changed or deleted (usually an empty list). The cursor is kept apart
// from the list on purpose: a deleted record leaves the list, but the cursor must not go back, or the
// same deletion would be sent again on every poll.
// `initial` is what the server already loaded for the first paint (SSR): { meals, naps } or null.
export function useChildDay(childId, initial, ms = POLL_MS) {
  const [meals, setMeals] = useState(initial?.meals || []);
  const [naps, setNaps] = useState(initial?.naps || []);
  const [error, setError] = useState('');
  const [loaded, setLoaded] = useState(Boolean(initial));
  const [checkedAt, setCheckedAt] = useState(null);
  const known = useRef({ meals: initial?.meals || [], naps: initial?.naps || [] });
  const cursor = useRef({ meals: newest(initial?.meals || []), naps: newest(initial?.naps || []) });
  const busy = useRef(false);

  const check = useCallback(async () => {
    // A slow answer must not pile up requests: while one is still on its way, skip this tick.
    if (busy.current) return;
    busy.current = true;
    const id = encodeURIComponent(childId);
    const day = `date=${todayYmd()}`;
    const since = (key) => (cursor.current[key] ? `&since=${encodeURIComponent(cursor.current[key])}` : '');
    try {
      const [newMeals, newNaps] = await Promise.all([
        apiFetch('meals', `/meals/child/${id}?${day}${since('meals')}`),
        apiFetch('naps', `/naps/child/${id}?${day}${since('naps')}`),
      ]);
      const gotMeals = Array.isArray(newMeals) ? newMeals : [];
      const gotNaps = Array.isArray(newNaps) ? newNaps : [];
      known.current = { meals: merge(known.current.meals, gotMeals), naps: merge(known.current.naps, gotNaps) };
      cursor.current = { meals: newest(gotMeals, cursor.current.meals), naps: newest(gotNaps, cursor.current.naps) };
      setMeals(known.current.meals);
      setNaps(known.current.naps);
      setError('');
      setLoaded(true);
      setCheckedAt(new Date());
    } catch (err) {
      setError(err.message || 'Request failed');
    } finally {
      busy.current = false;
    }
  }, [childId]);

  usePolling(check, ms);
  return { meals, naps, error, loaded, checkedAt, reload: check };
}
