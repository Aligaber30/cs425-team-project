import Link from 'next/link';
import Butterfly from '@/components/Butterfly';
import DayPicker from '@/components/DayPicker';
import Icon from '@/components/Icon';

export default function Home() {
  return (
    <div className="page-home">
      <section className="hero">
        <div className="wrap hero-grid">
          <div>
            <h1>Your child&apos;s day, as it happens.</h1>
            <p className="hero-lead">
              Check-in, meals, naps and messages from the teachers, all in one calm place.
            </p>
            <div className="hero-actions">
              <Link href="/login" className="button button-primary">Log in</Link>
              <Link href="/signup" className="button button-secondary">Request an account</Link>
            </div>
          </div>
          <div className="hero-stage">
            <i className="blob blob-pink" />
            <i className="blob blob-sky" />
            <i className="blob blob-sun" />
            <Butterfly />
            <div className="live-chip">
              <i className="live-dot" />
              <span><strong>Lina</strong> checked in at 08:12</span>
            </div>
          </div>
        </div>
      </section>

      <section className="sec">
        <div className="wrap">
          <h2>What a day can look like</h2>
          <p className="sec-sub">Pick a moment to see what you will see on your phone.</p>
          <DayPicker />
        </div>
      </section>

      <section className="sec sec-alt">
        <div className="wrap">
          <h2>Open your dashboard</h2>
          <p className="sec-sub">Choose how you use WWS Nursery. You will log in first.</p>
          <div className="doors">
            <Link href="/login" className="door door-pink">
              <Icon name="parent" size={28} />
              <h3>Parent</h3>
              <p>See check-in, meals, naps and messages from the teachers.</p>
            </Link>
            <Link href="/login" className="door door-sky">
              <Icon name="teacher" size={28} />
              <h3>Teacher</h3>
              <p>Scan children in and post updates.</p>
            </Link>
            <Link href="/login" className="door door-sun">
              <Icon name="admin" size={28} />
              <h3>Admin</h3>
              <p>Approve sign-ups and manage users.</p>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
