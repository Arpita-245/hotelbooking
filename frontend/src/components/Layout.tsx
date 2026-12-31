import { Outlet, useLocation } from 'react-router-dom';
import { Footer } from './Footer';
import { Navbar } from './Navbar';

export function Layout() {
  const location = useLocation();
  const isHome = location.pathname === '/';

  return (
    <div className="flex min-h-screen flex-col bg-alabaster text-espresso">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-sm focus:bg-espresso focus:px-4 focus:py-2 focus:text-xs focus:font-medium focus:uppercase focus:tracking-[0.16em] focus:text-alabaster"
      >
        Skip to main content
      </a>

      <Navbar />

      <main
        id="main-content"
        className={`flex-1 ${isHome ? '' : 'pt-20 print:pt-0'}`}
      >
        <Outlet />
      </main>

      <Footer />
    </div>
  );
}
