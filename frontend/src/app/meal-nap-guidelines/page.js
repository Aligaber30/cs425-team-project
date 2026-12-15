import GuidelinesPage from '@/features/day/GuidelinesPage';

// SSG: the guidelines are the same for every visitor and nothing is loaded from a service, so
// the page is built once when the site is built (no fetch, no cookies, no revalidate).
// 'force-static' makes the build fail instead of silently turning it dynamic if someone adds
// something that needs a request.
export const dynamic = 'force-static';
export const metadata = {
  title: 'Meal and nap guidelines · WWS Nursery',
  description: 'Nutrition, meals, sleep and nap guidelines for parents of children aged one to six.',
};

export default function Page() {
  return <GuidelinesPage />;
}
