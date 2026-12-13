import ComingSoon from '@/components/ComingSoon';

// SSG: the page is built once when the site is built.

export default function Page() {
  return <ComingSoon title="Daily routine" owner="Member 3" service="meals-service" mode="SSG" />;
}
