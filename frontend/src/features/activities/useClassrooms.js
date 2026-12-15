'use client';

import { useState } from 'react';
import { getSession } from '@/lib/auth';
import { useFetch } from '@/lib/useFetch';

// The classes a teacher can choose from: every class that has children (Hala's children-service)
// and the teacher's own class (Shahd's users-service), which is also the first choice.
export function useClassrooms() {
  const [session] = useState(() => getSession());
  const children = useFetch('children', '/children');
  const me = useFetch('users', `/users/${encodeURIComponent(session?.userId || '')}`);

  const own = me.data?.classroom || '';
  const names = (Array.isArray(children.data) ? children.data : []).map((c) => c.classroom);
  const classrooms = [...new Set([...(own ? [own] : []), ...names])].sort();
  return {
    classrooms,
    first: own || classrooms[0] || '',
    loading: children.loading || me.loading,
    // One of the two answers is enough to work with.
    error: classrooms.length === 0 ? children.error || me.error : '',
    reload: () => {
      children.reload();
      me.reload();
    },
  };
}
