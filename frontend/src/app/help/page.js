import HelpPage from '@/features/messaging/HelpPage';

// SSG: the questions and answers are the same for every visitor and nothing is loaded from a service,
// so the page is built once when the site is built (no request reaches a service when it is opened).
export const dynamic = 'force-static';
export const metadata = { title: 'Help · WWS Nursery' };

export default function Page() {
  return <HelpPage />;
}
