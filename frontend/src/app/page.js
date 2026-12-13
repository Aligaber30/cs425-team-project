import Link from 'next/link'

export default function Home() {
  return (
    <div className="page page-home">
      <section className="hero-panel">
        <div className="hero-copy">
          <p className="eyebrow">Welcome to WWS Nursery</p>
          <h1>Grow, giggle, and explore in a pastel paradise.</h1>
          <p className="hero-text">
            WWS Nursery helps little learners thrive with safe play areas, caring teachers, and family-first programs.
            Discover a joyful nursery experience built on love, learning, and creativity.
          </p>
          <div className="hero-actions">
            <Link href="/signup" className="button button-primary">Join the family</Link>
            <Link href="/about" className="button button-secondary">Our location</Link>
          </div>
        </div>

        <aside className="hero-card">
          <div className="hero-card-top">
            <div className="pill babyblue">Baby-safe spaces</div>
            <div className="pill babypink">Creative play</div>
          </div>
          <div className="hero-card-content">
            <div className="card-icon">🦋</div>
            <h2>Fun for every child</h2>
            <p>
              From story time to art corners, our nursery blends gentle guidance with bold imagination.
            </p>
          </div>
          <div className="hero-card-footer">
            <span>📍 123 Sunshine Lane</span>
            <span>🕊️ Clean, calm, cheerful</span>
          </div>
        </aside>
      </section>

      <section className="feature-grid">
        <article className="feature-card">
          <div className="feature-icon">🐬</div>
          <h3>Ocean-themed play</h3>
          <p>Soft blue corners, dolphin games and sensory water tables delight every explorer.</p>
        </article>
        <article className="feature-card">
          <div className="feature-icon">🦋</div>
          <h3>Butterfly learning</h3>
          <p>Bright group lessons and gentle discovery help children spread their wings.</p>
        </article>
        <article className="feature-card">
          <div className="feature-icon">🐻</div>
          <h3>Cute care team</h3>
          <p>Warm caregivers, trusted teachers, and parent support make every day safe and happy.</p>
        </article>
      </section>

      <section className="info-strip">
        <div>
          <h2>Why families love WWS Nursery</h2>
          <p>
            Our nursery blends friendly learning spaces with flexible options for parents, teachers, and administrators.
            Find the support you need as your child grows.
          </p>
        </div>
        <div className="info-bubbles">
          <span className="bubble bubble-blue">🍼</span>
          <span className="bubble bubble-pink">🎨</span>
          <span className="bubble bubble-grey">📚</span>
        </div>
      </section>
    </div>
  )
}
