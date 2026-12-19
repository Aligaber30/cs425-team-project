'use client';

import { useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { getSession } from '@/lib/auth';
import { SERVICE_URLS } from '@/lib/config';

// The live chat (messaging-service, Socket.IO). Same address as every other messaging call: the API
// Gateway when NEXT_PUBLIC_API_URL is set (it forwards /messages/socket.io), otherwise the service itself.
const CHAT_URL = SERVICE_URLS.messaging;
const CHAT_PATH = '/messages/socket.io';

// Connects once with the login token and calls the handlers when something happens:
//   onMessage({ childId, childName, classroom, message })  a new message for one of my conversations
//   onRead({ childId, by })                                 a side read a conversation ("parent" or "teacher")
//   onReconnect()                                            back online after a drop: reload what may be missed
// The server decides which conversations reach this browser from the token, never from the page.
// Returns { status, problem }: status is "connecting", "live" or "offline".
export function useChatSocket({ onMessage, onRead, onReconnect }) {
  const [status, setStatus] = useState('connecting');
  const [problem, setProblem] = useState('');
  const handlers = useRef({ onMessage, onRead, onReconnect });
  useEffect(() => {
    handlers.current = { onMessage, onRead, onReconnect };
  }, [onMessage, onRead, onReconnect]);

  useEffect(() => {
    const token = getSession()?.token;
    if (!token) {
      setStatus('offline');
      return undefined;
    }
    const socket = io(CHAT_URL, { path: CHAT_PATH, auth: { token }, transports: ['websocket'] });
    let connectedBefore = false;

    socket.on('connect', () => {
      setStatus('live');
      setProblem('');
      // Messages written while we were away did not reach us: reload once.
      if (connectedBefore) handlers.current.onReconnect?.();
      connectedBefore = true;
    });
    socket.on('disconnect', () => setStatus('offline'));
    socket.on('connect_error', () => setStatus('offline'));
    // The server refused us (for example an expired login). Say why; Socket.IO keeps trying.
    socket.on('chat:error', (e) => setProblem(e?.message || ''));
    socket.on('message:new', (e) => handlers.current.onMessage?.(e));
    socket.on('conversation:read', (e) => handlers.current.onRead?.(e));

    return () => {
      socket.disconnect();
    };
  }, []);

  return { status, problem };
}
