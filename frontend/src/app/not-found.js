import Link from 'next/link';
import Butterfly from '@/components/Butterfly';

export default function NotFound() {
  return (
    <div className="notfound">
      <Butterfly id="wing-404" className="butterfly-small" />
      <h1>Page not found</h1>
      <p>The page you are looking for has flown away. Let&apos;s get you back home.</p>
      <Link href="/" className="button button-primary">Back to home</Link>
    </div>
  );
}
