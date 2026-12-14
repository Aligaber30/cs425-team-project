import RulesPage from '@/features/attendance/RulesPage';

// SSG: nothing here changes per visitor and nothing is loaded from a service, so the
// page is built once when the site is built.
export const dynamic = 'force-static';
export const metadata = { title: 'Attendance rules · WWS Nursery' };

export default function Page() {
  return <RulesPage />;
}
