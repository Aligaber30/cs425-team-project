export const metadata = { title: 'About · WWS Nursery' };

export default function About() {
  return (
    <div className="page page-about">
      <section className="page-intro">
        <span className="eyebrow">About WWS Nursery</span>
        <h1>Find our cozy nursery and learn how we care for every little friend.</h1>
        <p>
          Our nursery is built for families who want a bright, friendly early learning space. Explore our location,
          open programs, and welcoming staff.
        </p>
      </section>

      <section className="about-grid">
        <div className="map-panel">
          <div className="map-header">
            <span>📍 Our location</span>
            <h2>See WWS Nursery on the map</h2>
          </div>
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
          <div className="info-card">
            <h3>Safe growth spaces</h3>
            <p>Every classroom is designed for calm bonding, playful learning, and easy parent communication.</p>
          </div>
          <div className="info-card">
            <h3>Parent & teacher support</h3>
            <p>Strong coordination between teachers, administrators, and families creates a happy nursery team.</p>
          </div>
          <div className="info-card">
            <h3>Creative daily routines</h3>
            <p>Music, story circles, art time, and quiet rest are balanced so children feel secure and joyful.</p>
          </div>
        </div>
      </section>
    </div>
  )
}
