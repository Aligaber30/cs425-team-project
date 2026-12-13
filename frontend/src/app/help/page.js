import ComingSoon from '@/components/ComingSoon';

// SSG: the page is built once when the site is built.

export default function Page() {
  return <ComingSoon title="Help and FAQ" owner="Member 4" service="messaging-service" mode="SSG" />;
}
