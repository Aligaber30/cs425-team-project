import { redirect } from 'next/navigation';
import MyChildrenPage from '@/features/children/MyChildrenPage';
import { getServerSession, serverFetch } from '@/lib/server';

// SSR: built on the server for every request. The server reads the login cookie and asks
// children-service for this parent's children with the parent's own token, so the page
// arrives already filled in. children-service checks the token too: a parent can only
// ever get their own children.
export const dynamic = 'force-dynamic';

export default async function Page() {
  const session = await getServerSession();
  if (!session || session.userRole !== 'parent') redirect('/login');

  let children = null;
  let error = '';
  try {
    children = await serverFetch('children', `/children/parent/${encodeURIComponent(session.userId)}`, {
      token: session.token,
    });
  } catch (err) {
    if (err.status === 401 || err.status === 403) redirect('/login'); // the token is not valid any more
    error = err.status === 0 ? 'children-service is not reachable right now. Please try again in a moment.' : err.message;
  }

  return <MyChildrenPage parentName={session.userName} children={Array.isArray(children) ? children : []} error={error} />;
}
