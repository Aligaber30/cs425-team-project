import { redirect } from 'next/navigation';
import GradesPage from '@/features/learning/GradesPage';
import { getServerSession, serverFetch } from '@/lib/server';

// SSR: built on the server for every request, because grades are private and different for
// every parent. The server asks children-service who this parent's children are, then
// learning-service for each child's grades, always with the parent's own token.
export const dynamic = 'force-dynamic';

export default async function Page() {
  const session = await getServerSession();
  if (!session || session.userRole !== 'parent') redirect('/login');
  const { token, userId } = session;

  let reports = [];
  let error = '';
  try {
    const children = await serverFetch('children', `/children/parent/${encodeURIComponent(userId)}`, { token });
    reports = await Promise.all(
      children.map(async (child) => ({
        child,
        grades: await serverFetch('learning', `/grades/child/${encodeURIComponent(child._id)}`, { token }),
      })),
    );
  } catch (err) {
    if (err.status === 401 || err.status === 403) redirect('/login'); // the token is not valid any more
    error = err.status === 0 ? 'The grades are not reachable right now. Please try again in a moment.' : err.message;
  }

  return <GradesPage reports={reports} error={error} />;
}
