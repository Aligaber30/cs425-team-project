'use client';

import WebhooksPage from '@/features/messaging/WebhooksPage';

// CSR: runs in the browser with the admin's login. The deliveries log refreshes itself every few
// seconds, so the admin can watch messaging-service retry a subscriber that is down.
export default function Page() {
  return <WebhooksPage />;
}
