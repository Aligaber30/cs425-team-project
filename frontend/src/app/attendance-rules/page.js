import ComingSoon from '@/components/ComingSoon';

// SSG: the page is built once when the site is built.

export default function Page() {
  return <ComingSoon title="Attendance rules" owner="Member 2" service="attendance-service" mode="SSG" />;
}
