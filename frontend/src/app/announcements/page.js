import AnnouncementsPage from '@/features/reports/AnnouncementsPage';
import { SERVICE_URLS } from '@/lib/config';

// ISR: the page is built once, then rebuilt in the background at most every 60 seconds.
// Everyone sees the same news, and nobody is logged in here, so one saved copy can serve every visitor:
// fast to open, and reports-service is asked at most once a minute however many families visit.
export const revalidate = 60;
export const metadata = { title: 'Announcements · WWS Nursery' };

async function loadAnnouncements() {
  try {
    // While developing (npm run dev) we skip the saved copy so you see changes and errors at once.
    // On the real site the answer is kept for 60 seconds, which is what makes this page ISR.
    const options = process.env.NODE_ENV === 'development' ? { cache: 'no-store' } : { next: { revalidate: 60 } };
    const res = await fetch(`${SERVICE_URLS.reports}/announcements`, options);
    if (!res.ok) throw new Error(`reports-service answered ${res.status}`);
    return { announcements: await res.json(), failed: false };
  } catch {
    // The page must still open when the service is down (also while the site is being built).
    return { announcements: [], failed: true };
  }
}

export default async function Page() {
  const { announcements, failed } = await loadAnnouncements();
  // Shown at the bottom so you can see ISR working: this time only changes when the page is rebuilt.
  const builtAt = new Date().toLocaleTimeString('en-GB', { timeZone: 'Africa/Cairo', hour: '2-digit', minute: '2-digit', second: '2-digit' });
  return <AnnouncementsPage announcements={announcements} failed={failed} builtAt={builtAt} />;
}
