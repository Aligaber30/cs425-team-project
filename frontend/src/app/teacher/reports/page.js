'use client';

import TeacherReportsPage from '@/features/reports/TeacherReportsPage';

// CSR: runs in the browser with the teacher's login. The class, the day and the forms all change
// while the teacher works, so the page loads its data from reports-service itself.
export default function Page() {
  return <TeacherReportsPage />;
}
