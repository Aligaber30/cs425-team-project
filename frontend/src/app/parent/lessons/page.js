import LessonPlanPage from '@/features/learning/LessonPlanPage';
import { SERVICE_URLS } from '@/lib/config';

// ISR: the page is built once, then rebuilt in the background at most every 60 seconds.
// Every family sees the same plan, and GET /lessons/plan is public and holds nothing private.
export const revalidate = 60;

async function loadPlan() {
  try {
    const res = await fetch(`${SERVICE_URLS.learning}/lessons/plan`, { next: { revalidate: 60 } });
    if (!res.ok) throw new Error(`learning-service answered ${res.status}`);
    return { lessons: (await res.json()).lessons, failed: false };
  } catch {
    return { lessons: [], failed: true }; // the page still builds, and tries again in 60 s
  }
}

export default async function Page() {
  const { lessons, failed } = await loadPlan();
  // Only changes when the page is rebuilt, so you can see ISR working.
  const builtAt = new Date().toLocaleTimeString('en-GB', { timeZone: 'Africa/Cairo' });
  return <LessonPlanPage lessons={lessons} failed={failed} builtAt={builtAt} />;
}
