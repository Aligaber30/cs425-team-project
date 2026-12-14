import ComingSoon from '@/components/ComingSoon';

// ISR: the page is built once, then rebuilt in the background every 60 seconds.
export const revalidate = 60;

export default function Page() {
  return <ComingSoon title="Our staff" owner="Shahd" service="users-service" mode="ISR" />;
}
