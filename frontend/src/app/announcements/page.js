import ComingSoon from '@/components/ComingSoon';

// ISR: the page is built once, then rebuilt in the background every 60 seconds.
export const revalidate = 60;

export default function Page() {
  return <ComingSoon title="Announcements" owner="Member 4" service="reports-service" mode="ISR" />;
}
