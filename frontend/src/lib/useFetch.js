'use client';

import { useCallback, useEffect, useState } from 'react';
import { apiFetch } from './api';

// Loads data from one service when the page opens (client-side pages).
//   const { data, loading, error, reload } = useFetch('children', '/children');
// Pair it with <AsyncView> so loading, empty and error states look the same everywhere.
export function useFetch(service, path) {
  const [state, setState] = useState({ data: null, loading: true, error: '' });

  const load = useCallback(async () => {
    setState((s) => ({ ...s, loading: true, error: '' }));
    try {
      const data = await apiFetch(service, path);
      setState({ data, loading: false, error: '' });
    } catch (e) {
      setState({ data: null, loading: false, error: e.message || 'Request failed' });
    }
  }, [service, path]);

  useEffect(() => {
    load();
  }, [load]);

  return { ...state, reload: load };
}
