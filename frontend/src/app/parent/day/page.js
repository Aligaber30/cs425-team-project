import { redirect } from 'next/navigation';
import DayFeed from '@/features/day/DayFeed';
import { getServerSession, serverFetch } from '@/lib/server';
import { todayYmd } from '@/features/attendance/format';

// SSR: built on the server for every request. The server reads the login cookie, asks children-service
// for this parent's children and loads the first child's meals and naps of today with the parent's own
// token, so the page arrives already filled in. Then the browser keeps it live (short polling).
export const dynamic = 'force-dynamic';

export default async function Page() {
  const session = await getServerSession();
  if (!session || session.userRole !== 'parent') redirect('/login');

  let children = [];
  let initial = null;
  let error = '';
  try {
    const found = await serverFetch('children', `/children/parent/${encodeURIComponent(session.userId)}`, { token: session.token });
    children = Array.isArray(found) ? found : [];
  } catch (err) {
    if (err.status === 401 || err.status === 403) redirect('/login');
    error = err.status === 0 ? 'children-service is not reachable right now. Please try again in a moment.' : err.message;
  }

  if (children.length > 0) {
    const id = encodeURIComponent(children[0]._id);
    const day = todayYmd();
    // If either service is down the page still opens; the browser keeps trying every few seconds.
    const [meals, naps] = await Promise.all([
      serverFetch('meals', `/meals/child/${id}?date=${day}`, { token: session.token }).catch(() => null),
      serverFetch('naps', `/naps/child/${id}?date=${day}`, { token: session.token }).catch(() => null),
    ]);
    if (Array.isArray(meals) && Array.isArray(naps)) initial = { meals, naps };
  }

  return <DayFeed parentName={session.userName} children={children} initial={initial} error={error} />;
}
