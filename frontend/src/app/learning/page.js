import HowWeLearnPage from '@/features/learning/HowWeLearnPage';

// SSG: plain text, the same for everyone, so the page is built once when the site is built.
export const dynamic = 'force-static';
export const metadata = { title: 'How we learn · WWS Nursery' };

export default function Page() {
  return <HowWeLearnPage />;
}
