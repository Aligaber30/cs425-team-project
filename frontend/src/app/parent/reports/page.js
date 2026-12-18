import { redirect } from 'next/navigation';
import ParentReportsPage from '@/features/reports/ParentReportsPage';
import { cairoDay } from '@/features/reports/format';
import { getServerSession, serverFetch } from '@/lib/server';

// SSR: built on the server for every request. The server reads the login cookie and asks reports-service
// for this parent's children and their reports with the parent's own token, so the page arrives already
// filled in, and always shows the latest report. reports-service asks children-service whose children
// these are, so a parent can only ever get their own.
export const dynamic = 'force-dynamic';
export const metadata = { title: 'Daily reports · WWS Nursery' };

const DAYS = 14;

export default async function Page() {
  const session = await getServerSession();
  if (!session || session.userRole !== 'parent') redirect('/login');

  let children = [];
  let error = '';
  try {
    const found = await serverFetch('reports', `/reports/my-children?days=${DAYS}`, { token: session.token });
    children = Array.isArray(found) ? found : [];
  } catch (err) {
    if (err.status === 401) redirect('/login'); // the token is not valid any more
    error = err.status === 0 ? 'reports-service is not reachable right now. Please try again in a moment.' : err.message;
  }

  return <ParentReportsPage children={children} days={DAYS} today={cairoDay()} error={error} />;
}
