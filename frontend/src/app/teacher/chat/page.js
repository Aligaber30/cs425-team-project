'use client';

import ChatPage from '@/features/messaging/ChatPage';

// CSR: runs in the browser with the teacher's login, and keeps a live connection (Socket.IO)
// open so parents' messages appear at once.
export default function Page() {
  return <ChatPage role="teacher" />;
}
