import { useEffect } from 'react';
import { useLocation, useOutlet } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Footer } from './Footer';
import { Navbar } from './Navbar';
import { useSmoothScroll } from './SmoothScroll';

const ROUTE_TITLES: Record<string, string> = {
  '/': 'Aurelia Grand Hotel | Coastal Sanctuary & Reservations',
  '/rooms': 'Rooms & Suites | Aurelia Grand Hotel',
  '/book': 'Complete Your Stay | Aurelia Grand Hotel',
  '/bookings': 'My Stays & Reservation Lookup | Aurelia Grand Hotel',
  '/login': 'Sign In | Aurelia Grand Hotel',
  '/profile': 'Account Profile | Aurelia Grand Hotel',
  '/staff/login': 'Staff Portal Sign In | Aurelia Grand Hotel',
  '/admin': 'Staff Portal | Aurelia Grand Hotel',
};

export function Layout() {
  const location = useLocation();
  const outlet = useOutlet();
  const { notifyRouteExitComplete } = useSmoothScroll();
  const isHome = location.pathname === '/';

  useEffect(() => {
    const exact = ROUTE_TITLES[location.pathname];
    if (exact) {
      document.title = exact;
    } else if (location.pathname.startsWith('/rooms/')) {
      document.title = 'Residence Details | Aurelia Grand Hotel';
    } else if (location.pathname.startsWith('/confirmation/')) {
      document.title = 'Reservation Folio | Aurelia Grand Hotel';
    } else {
      document.title = 'Aurelia Grand Hotel';
    }
  }, [location.pathname]);

  return (
    <div className="flex min-h-screen flex-col bg-porcelain text-bark">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:bg-ocean focus:px-4 focus:py-2 focus:text-[11px] focus:font-medium focus:uppercase focus:tracking-[0.18em] focus:text-porcelain"
      >
        Skip to main content
      </a>

      <Navbar />

      <main
        id="main-content"
        tabIndex={-1}
        className={`flex-1 focus:outline-none ${isHome ? '' : 'pt-[72px] lg:pt-[84px] print:pt-0'}`}
      >
        {/* Opacity-only transition: never introduce a CSS transform ancestor above GSAP pin:true */}
        <AnimatePresence
          mode="wait"
          initial={false}
          onExitComplete={notifyRouteExitComplete}
        >
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          >
            {outlet}
          </motion.div>
        </AnimatePresence>
      </main>

      <Footer />
    </div>
  );
}
