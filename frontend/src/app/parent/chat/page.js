'use client';

import ChatPage from '@/features/messaging/ChatPage';

// CSR: runs in the browser with the parent's login, and keeps a live connection (Socket.IO)
// open so the teachers' answers appear at once.
export default function Page() {
  return <ChatPage role="parent" />;
}
