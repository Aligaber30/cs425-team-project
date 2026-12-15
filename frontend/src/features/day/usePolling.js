'use client';

import { useEffect, useRef } from 'react';

// SHORT POLLING (my real-time feature): ask the server "anything new?" every few seconds.
// Calls tick() right away and then every `ms` milliseconds, and stops when the page closes.
// It also pauses while the browser tab is hidden and asks again as soon as it is shown,
// so a forgotten tab does not keep calling the services.
//   usePolling(() => reload(), 5000);
export function usePolling(tick, ms = 5000) {
  const tickRef = useRef(tick);
  useEffect(() => {
    tickRef.current = tick;
  }, [tick]);

  useEffect(() => {
    const run = () => {
      if (document.visibilityState === 'visible') tickRef.current?.();
    };
    run();
    const timer = setInterval(run, ms);
    document.addEventListener('visibilitychange', run);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', run);
    };
  }, [ms]);
}
