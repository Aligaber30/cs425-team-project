import StaffPage from '@/features/staff/StaffPage';
import { SERVICE_URLS } from '@/lib/config';

// ISR: the page is built once, then rebuilt in the background at most every 60 seconds.
// Everyone sees the same list, so it is safe to share and fast to serve.
export const revalidate = 60;
export const metadata = { title: 'Our staff · WWS Nursery' };

async function loadTeachers() {
  try {
    const res = await fetch(`${SERVICE_URLS.users}/users/public/teachers`, { next: { revalidate: 60 } });
    if (!res.ok) throw new Error(`users-service answered ${res.status}`);
    return { teachers: await res.json(), failed: false };
  } catch {
    // The page must still open when the service is down (also while the site is being built).
    return { teachers: [], failed: true };
  }
}

export default async function Page() {
  const { teachers, failed } = await loadTeachers();
  // Shown at the bottom so you can see ISR working: this time only changes when the page is rebuilt.
  const builtAt = new Date().toLocaleTimeString('en-GB', { timeZone: 'Africa/Cairo', hour: '2-digit', minute: '2-digit', second: '2-digit' });
  return <StaffPage teachers={teachers} failed={failed} builtAt={builtAt} />;
}
