import ComingSoon from '@/components/ComingSoon';

// SSR: this page is built on the server for every request.
export const dynamic = 'force-dynamic';

export default function Page() {
  return <ComingSoon title="Sign-up requests" owner="Shahd" service="users-service" mode="SSR" />;
}
