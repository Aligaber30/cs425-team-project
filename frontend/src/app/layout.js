import './globals.css';
import Header from '@/components/Header';
import Footer from '@/components/Footer';

export const metadata = {
  title: 'WWS Nursery',
  description: 'WWS Nursery: parents, teachers and admins in one place.',
  icons: { icon: '/wws-icon.jpeg' },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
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
