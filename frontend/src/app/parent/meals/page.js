import MealsToday from '@/features/meals/MealsToday';
import { SERVICE_URLS } from '@/lib/config';

// ISR: the page is built once, then rebuilt in the background every 60 seconds.
// The numbers at the top are the same for every parent, so they can be cached. A parent's own
// children's meals are loaded in the browser with their login.
export const revalidate = 60;

async function loadSummary() {
  try {
    const res = await fetch(`${SERVICE_URLS.meals}/meals/summary`, { next: { revalidate: 60 } });
    return res.ok ? await res.json() : null;
  } catch {
    return null; // meals-service is down or asleep: the page still builds
  }
}

export default async function Page() {
  return <MealsToday summary={await loadSummary()} />;
}
