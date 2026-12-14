import localFont from 'next/font/local';
import './globals.css';
import Header from '@/components/Header';
import Footer from '@/components/Footer';

// Fonts are stored in ./fonts (open licence), so builds work without internet.
// Headings use Bricolage Grotesque, body text uses Nunito Sans (see globals.css).
const display = localFont({
  src: './fonts/BricolageGrotesque-latin-wght.woff2',
  variable: '--font-display',
  weight: '200 800',
  display: 'swap',
});
const body = localFont({
  src: './fonts/NunitoSans-latin-wght.woff2',
  variable: '--font-body',
  weight: '200 1000',
  display: 'swap',
});

export const metadata = {
  title: 'WWS Nursery',
  description: 'WWS Nursery: parents, teachers and admins in one place.',
  icons: { icon: '/wws-icon.jpeg' },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable}`}>
      <body>
        <div className="app-shell">
          <Header />
          <main className="page-shell">{children}</main>
          <Footer />
        </div>
      </body>
    </html>
  );
}
