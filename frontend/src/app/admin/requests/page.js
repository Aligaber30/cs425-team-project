import RequestsPage from '@/features/admin/RequestsPage';

// SSR: the page shell is built on the server for every request. The requests themselves load in the
// browser (they need the logged-in admin's token) and update live through the alert stream.
export const dynamic = 'force-dynamic';

export default function Page() {
  return <RequestsPage />;
}
