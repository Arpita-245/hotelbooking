import { useLocation, useOutlet } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Footer } from './Footer';
import { Navbar } from './Navbar';
import { useSmoothScroll } from './SmoothScroll';

export function Layout() {
  const location = useLocation();
  const outlet = useOutlet();
  const { notifyRouteExitComplete } = useSmoothScroll();
  const isHome = location.pathname === '/';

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
        className={`flex-1 ${isHome ? '' : 'pt-[70px] lg:pt-[84px] print:pt-0'}`}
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
