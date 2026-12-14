import ComingSoon from '@/components/ComingSoon';

// SSR: this page is built on the server for every request.
export const dynamic = 'force-dynamic';

export default function Page() {
  return <ComingSoon title="Child's day" owner="Ali" service="naps-service" mode="SSR" />;
}
