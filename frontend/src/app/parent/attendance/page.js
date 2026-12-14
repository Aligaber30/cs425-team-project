import PageHeader from '@/components/ui/PageHeader';
import { SERVICE_URLS } from '@/lib/config';
import MyAttendance from '@/features/attendance/MyAttendance';
import NurseryToday from '@/features/attendance/NurseryToday';

// ISR: the page is built once, then rebuilt in the background every 60 seconds.
// What is rebuilt is the same for every family: today's numbers for the whole nursery
// (GET /attendance/summary, no names). A built page has no login, so each parent's own
// child's history is loaded in the browser with their login (MyAttendance), and check-ins
// arrive live from the attendance feed.
export const revalidate = 60;

async function loadSummary() {
  try {
    const res = await fetch(`${SERVICE_URLS.attendance}/attendance/summary`, { next: { revalidate: 60 } });
    return res.ok ? await res.json() : null;
  } catch {
    return null; // attendance-service is down: the page still builds, and tries again in 60 s
  }
}

export default async function Page() {
  const summary = await loadSummary();
  return (
    <>
      <PageHeader title="Attendance" subtitle="When your child arrived and was picked up" />
      <NurseryToday summary={summary} />
      <MyAttendance />
    </>
  );
}
