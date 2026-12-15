'use client';

import { useEffect, useState } from 'react';
import { apiFetch } from '@/lib/api';

const RETRY_MS = 3000;
// Longer than the server's 25 seconds and a free host waking up (the gateway waits 65 seconds).
const GIVE_UP_MS = 70_000;

// The live board's real-time part: HTTP LONG POLLING.
// The first answer comes at once. After that the browser asks "tell me when it is no longer
// version X", and activities-service keeps that question open until something changes, at most
// 25 seconds. Every answer is followed by the next question, so there is always one waiting.
// When a question fails the last board stays on the screen and it tries again after 3 seconds.
export function useLiveBoard(classroom) {
  const [state, setState] = useState({ board: null, clockOffset: 0, error: '' });

  useEffect(() => {
    if (!classroom) return undefined;
    const leave = new AbortController();
    let version = '';
    let timer;
    setState({ board: null, clockOffset: 0, error: '' });

    async function ask() {
      try {
        const path = `/activities/board/${encodeURIComponent(classroom)}?after=${encodeURIComponent(version)}`;
        const signal = AbortSignal.any([leave.signal, AbortSignal.timeout(GIVE_UP_MS)]);
        const board = await apiFetch('activities', path, { signal });
        if (leave.signal.aborted) return;
        version = board.version;
        // How far this computer's clock is from the server's, so the countdown is right anyway.
        setState({ board, clockOffset: Date.parse(board.serverTime) - Date.now(), error: '' });
        ask();
      } catch (err) {
        if (leave.signal.aborted) return;
        setState((s) => ({ ...s, error: err.message || 'Request failed' }));
        timer = setTimeout(ask, RETRY_MS);
      }
    }
    ask();

    return () => {
      leave.abort(); // also frees the question that is waiting on the server
      clearTimeout(timer);
    };
  }, [classroom]);

  return state;
}

// The current time, again every half second, for countdowns between two questions.
export function useNow() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(timer);
  }, []);
  return now;
}

// 767000 -> "12:47", 3900000 -> "1:05:00". Never below zero.
export function formatCountdown(ms) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const pad = (n) => String(n).padStart(2, '0');
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  return hours ? `${hours}:${pad(minutes)}:${pad(total % 60)}` : `${minutes}:${pad(total % 60)}`;
}
