'use client';

import { useCallback, useRef, useState } from 'react';
import { apiFetch } from '@/lib/api';
import { todayYmd } from '@/features/attendance/format';
import { usePolling } from './usePolling';

// Merges new records into the list we already have (a changed record replaces its old version).
function merge(old, incoming) {
  if (incoming.length === 0) return old;
  const byId = new Map(old.map((r) => [r._id, r]));
  incoming.forEach((r) => byId.set(r._id, r));
  return [...byId.values()];
}

// The newest "updatedAt" in a list: the next question to the server is "what changed after this?".
const newest = (list) => list.reduce((max, r) => (r.updatedAt > max ? r.updatedAt : max), '');

// Today's meals and naps of ONE child, kept up to date by SHORT POLLING.
// The first call loads the whole day. Every call after that sends ?since=<newest change we have>,
// so the services answer with only what is new (usually an empty list), and a nap that just ended
// comes back too because ending it changes its updatedAt.
// `initial` is what the server already loaded for the first paint (SSR): { meals, naps } or null.
export function useChildDay(childId, initial, ms = 5000) {
  const [meals, setMeals] = useState(initial?.meals || []);
  const [naps, setNaps] = useState(initial?.naps || []);
  const [error, setError] = useState('');
  const [loaded, setLoaded] = useState(Boolean(initial));
  const [checkedAt, setCheckedAt] = useState(null);
  const known = useRef({ meals: initial?.meals || [], naps: initial?.naps || [] });

  const check = useCallback(async () => {
    const id = encodeURIComponent(childId);
    const day = `date=${todayYmd()}`;
    const sinceOf = (list) => {
      const t = newest(list);
      return t ? `&since=${encodeURIComponent(t)}` : '';
    };
    try {
      const [newMeals, newNaps] = await Promise.all([
        apiFetch('meals', `/meals/child/${id}?${day}${sinceOf(known.current.meals)}`),
        apiFetch('naps', `/naps/child/${id}?${day}${sinceOf(known.current.naps)}`),
      ]);
      known.current = {
        meals: merge(known.current.meals, Array.isArray(newMeals) ? newMeals : []),
        naps: merge(known.current.naps, Array.isArray(newNaps) ? newNaps : []),
      };
      setMeals(known.current.meals);
      setNaps(known.current.naps);
      setError('');
      setLoaded(true);
      setCheckedAt(new Date());
    } catch (err) {
      setError(err.message || 'Request failed');
    }
  }, [childId]);

  usePolling(check, ms);
  return { meals, naps, error, loaded, checkedAt, reload: check };
}
