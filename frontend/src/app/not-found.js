import Link from 'next/link'

export default function NotFound() {
  return (
    <div className="page page-notfound" style={{
      minHeight: '60vh',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      gap: '1.25rem',
      textAlign: 'center',
      padding: '3rem 1.5rem'
    }}>
      <div style={{ fontSize: '5rem' }}>🦋</div>
      <h1 style={{
        margin: 0,
        fontSize: '2.4rem',
        background: 'linear-gradient(135deg, #ff6b9d, #6db3ff)',
        WebkitBackgroundClip: 'text',
        WebkitTextFillColor: 'transparent',
        backgroundClip: 'text'
      }}>404 — Page Not Found</h1>
      <p style={{ color: '#5c6a7f', maxWidth: '420px', fontSize: '1rem' }}>
        Oops! The page you're looking for has flown away. Let's get you back to safety.
      </p>
      <Link href="/" className="button button-primary" style={{
        textDecoration: 'none',
        background: 'linear-gradient(135deg, #ff9ff3, #ff6b9d)',
        color: 'white',
        padding: '0.8rem 1.6rem',
        borderRadius: '50px',
        fontWeight: 700,
        boxShadow: '0 8px 20px rgba(255, 107, 157, 0.3)'
      }}>← Back to Home</Link>
    </div>
  )
}
