'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { apiFetch } from './api';

// Loads data from one service when the page opens (client-side pages).
//   const { data, loading, error, reload } = useFetch('children', '/children');
// A server-rendered (SSR) page can pass data it already loaded, so the first paint is not empty:
//   useFetch('registration', '/registrations?status=pending', { initialData: rowsFromServer })
// Pair it with <AsyncView> so loading, empty and error states look the same everywhere.
export function useFetch(service, path, { initialData } = {}) {
  const hasInitial = initialData !== undefined && initialData !== null;
  const [state, setState] = useState({ data: hasInitial ? initialData : null, loading: !hasInitial, error: '' });
  const skipFirstLoad = useRef(hasInitial);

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
    if (skipFirstLoad.current) {
      skipFirstLoad.current = false; // the server already gave us this data
      return;
    }
    load();
  }, [load]);

  return { ...state, reload: load };
}
