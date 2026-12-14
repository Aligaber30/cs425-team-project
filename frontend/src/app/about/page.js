import Icon from '@/components/Icon';

// SSG: nothing here changes per visitor, so the page is built once when the site is built.
export const dynamic = 'force-static';
export const metadata = { title: 'About · WWS Nursery' };

export default function About() {
  return (
    <div className="page-about">
      <section className="sec">
        <div className="wrap">
          <h1 className="page-title">Find our cozy nursery</h1>
          <p className="page-sub">
            Our nursery is built for families who want a bright, friendly early learning space.
            Explore our location and how we care for every little friend.
          </p>

          <div className="about-grid">
            <div className="map-panel">
              <span className="map-label"><Icon name="pin" size={16} /> Our location</span>
              <h2>See WWS Nursery on the map</h2>
              <iframe
                title="WWS Nursery location map"
                src="https://maps.google.com/maps?q=children%20garden%20park&t=&z=13&ie=UTF8&iwloc=&output=embed"
                loading="lazy"
                className="location-map"
              />
              <div className="map-footer">
                <p>6th of October, District 8, Villa 221</p>
                <p>Open weekdays 7:30 AM – 5:30 PM</p>
              </div>
            </div>

            <div className="about-panel">
              <div className="info-card door-pink">
                <h3>Safe growth spaces</h3>
                <p>Every classroom is designed for calm bonding, playful learning, and easy parent communication.</p>
              </div>
              <div className="info-card door-sky">
                <h3>Parent &amp; teacher support</h3>
                <p>Strong coordination between teachers, administrators, and families creates a happy nursery team.</p>
              </div>
              <div className="info-card door-sun">
                <h3>Creative daily routines</h3>
                <p>Music, story circles, art time, and quiet rest are balanced so children feel secure and joyful.</p>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
