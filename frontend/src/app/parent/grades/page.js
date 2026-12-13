import ComingSoon from '@/components/ComingSoon';

// SSR: this page is built on the server for every request.
export const dynamic = 'force-dynamic';

export default function Page() {
  return <ComingSoon title="Grades" owner="Member 5" service="learning-service" mode="SSR" />;
}
