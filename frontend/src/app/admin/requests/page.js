import { redirect } from 'next/navigation';
import RequestsPage from '@/features/admin/RequestsPage';
import { getServerSession, serverFetch } from '@/lib/server';

// SSR: built on the server for every request. The server reads the login cookie, asks registration-service
// for the waiting sign-up requests with the admin's token, and sends the page with the table
// already filled in. The browser then keeps it live through the alert stream (Server-Sent Events).
export const dynamic = 'force-dynamic';

export default async function Page() {
  const session = await getServerSession();
  if (!session || session.userRole !== 'admin') redirect('/login');

  let initialRows = null;
  try {
    initialRows = await serverFetch('registration', '/registrations?status=pending', { token: session.token });
  } catch (err) {
    if (err.status === 401 || err.status === 403) redirect('/login'); // the token is not valid any more
    // Any other problem (for example the service is down): the page still opens and loads in the browser.
  }
  return <RequestsPage initialRows={initialRows} />;
}
