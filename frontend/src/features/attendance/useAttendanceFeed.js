'use client';

import { useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { getSession } from '@/lib/auth';
import { SERVICE_URLS } from '@/lib/config';

// The live feed talks to attendance-service directly, because the API Gateway only forwards
// normal HTTP requests, not WebSocket connections.
const FEED_URL = process.env.NEXT_PUBLIC_ATTENDANCE_SERVICE_URL || SERVICE_URLS.attendance;

// Live attendance feed (attendance-service, socket.io event "attendance:update").
// Calls onUpdate(update) after every check-in or check-out:
//   - teachers and admins get every child
//   - a parent only gets their own children (the service decides from the login token)
// update = { action, message, child: { _id, code, name, classroom }, attendance }
// Returns true while the connection is open.
export function useAttendanceFeed(onUpdate) {
  const [live, setLive] = useState(false);
  const onUpdateRef = useRef(onUpdate);
  useEffect(() => {
    onUpdateRef.current = onUpdate;
  }, [onUpdate]);

  useEffect(() => {
    const token = getSession()?.token;
    if (!token) return undefined;
    const socket = io(FEED_URL, { auth: { token }, transports: ['websocket'] });
    socket.on('connect', () => setLive(true));
    socket.on('disconnect', () => setLive(false));
    socket.on('connect_error', () => setLive(false));
    socket.on('attendance:update', (update) => onUpdateRef.current?.(update));
    return () => {
      socket.disconnect();
    };
  }, []);

  return live;
}
