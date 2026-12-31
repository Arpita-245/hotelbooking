import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { LogOut, Menu, ShieldCheck, User, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion';
import { BrandLogo } from './BrandLogo';
import { MagneticButton } from './MagneticButton';
import { useSmoothScroll } from './SmoothScroll';

gsap.registerPlugin(ScrollTrigger);

interface NavItem {
  label: string;
  to: string;
  end?: boolean;
  hashTarget?: string;
}

/**
 * Full-width editorial header with scroll-triggered center-capsule navigation:
 * - Initial on `/`: transparent full-width bar, white logo, bare links, bordered Reserve.
 * - Scrolled (or light sub-pages): full-width flush warm ivory sticky bar (`0px` radius,
 *   subtle blur, bottom hairline & soft shadow), charcoal logo left, ONLY center nav
 *   links inside a 46px rounded capsule, Sign In + Reserve independently on the right.
 * - Scroll progress bar spans 100% viewport width at `top: 0` (`scaleX` GPU scrub).
 * - Mobile (`<1024px`): compact full-width sticky bar with logo left, Reserve + menu right.
 */
export function Navbar() {
  const { user, logout } = useAuth();
  const { scrollTo, pause, resume } = useSmoothScroll();
  const location = useLocation();
  const navigate = useNavigate();
  const prefersReduced = usePrefersReducedMotion();

  const isHome = location.pathname === '/';

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [isScrolled, setIsScrolled] = useState(() =>
    typeof window !== 'undefined' ? window.scrollY >= 32 : false,
  );
  const isScrolledRef = useRef(isScrolled);
  const drawerOpenRef = useRef(drawerOpen);
  const restoreFocusRef = useRef(true);

  const headerBgRef = useRef<HTMLDivElement>(null);
  const heroHairlineRef = useRef<HTMLDivElement>(null);
  const capsuleBgRef = useRef<HTMLDivElement>(null);
  const logoWhiteRef = useRef<HTMLImageElement>(null);
  const logoDarkRef = useRef<HTMLImageElement>(null);
  const progressRef = useRef<HTMLDivElement>(null);
  const tlRef = useRef<gsap.core.Timeline | null>(null);
  const drawerRef = useRef<HTMLElement>(null);
  const drawerCloseBtnRef = useRef<HTMLButtonElement>(null);

  const inverted = isHome && !isScrolled && !drawerOpen;

  useEffect(() => {
    const headerBg = headerBgRef.current;
    const heroHairline = heroHairlineRef.current;
    const capsuleBg = capsuleBgRef.current;
    const logoWhite = logoWhiteRef.current;
    const logoDark = logoDarkRef.current;
    const progressEl = progressRef.current;

    const setScrolledGuarded = (next: boolean) => {
      if (isScrolledRef.current === next) return;
      isScrolledRef.current = next;
      setIsScrolled(next);
    };

    const startScrolled = !isHome || window.scrollY >= 32;
    setScrolledGuarded(window.scrollY >= 32);

    const ctx = gsap.context(() => {
      // Full-viewport top scroll progress bar (GPU scaleX only)
      if (progressEl) {
        if (prefersReduced) {
          gsap.set(progressEl, { scaleX: 0 });
        } else {
          gsap.fromTo(
            progressEl,
            { scaleX: 0 },
            {
              scaleX: 1,
              ease: 'none',
              scrollTrigger: {
                trigger: document.documentElement,
                start: 'top top',
                end: 'bottom bottom',
                scrub: 0.15,
              },
            },
          );
        }
      }

      // Single paused GSAP timeline (450ms power3.out) drives header bg, center capsule,
      // hero hairline fade, and logo color cleanly in lockstep with zero layout shift.
      const tl = gsap.timeline({
        paused: true,
        defaults: { duration: prefersReduced ? 0 : 0.45, ease: 'power3.out' },
      });

      if (headerBg) {
        tl.fromTo(
          headerBg,
          { opacity: 0 },
          { opacity: 1 },
          0,
        );
      }

      if (heroHairline) {
        tl.fromTo(
          heroHairline,
          { opacity: 1 },
          { opacity: 0 },
          0,
        );
      }

      if (capsuleBg) {
        tl.fromTo(
          capsuleBg,
          {
            opacity: 0,
            scale: 0.96,
          },
          {
            opacity: 1,
            scale: 1,
          },
          0,
        );
      }

      if (logoWhite && logoDark) {
        tl.fromTo(
          logoWhite,
          { opacity: isHome ? 1 : 0 },
          { opacity: 0 },
          0,
        );
        tl.fromTo(
          logoDark,
          { opacity: isHome ? 0 : 1 },
          { opacity: 1 },
          0,
        );
      }

      if (startScrolled) {
        tl.progress(1);
      } else {
        tl.progress(0);
      }

      tlRef.current = tl;

      // Only toggle scroll transition on the hero home route; sub-pages remain solid ivory
      if (isHome) {
        ScrollTrigger.create({
          start: 32,
          end: 'max',
          onEnter: () => {
            setScrolledGuarded(true);
            if (!drawerOpenRef.current) tl.play();
          },
          onLeaveBack: () => {
            setScrolledGuarded(false);
            if (!drawerOpenRef.current) tl.reverse();
          },
        });
      }
    });

    return () => {
      tlRef.current = null;
      ctx.revert();
    };
  }, [isHome, prefersReduced]);

  // Synchronize logo/header cleanly if mobile drawer opens/closes at hero top
  useEffect(() => {
    drawerOpenRef.current = drawerOpen;
    const tl = tlRef.current;
    if (!tl || !isHome) return;
    if (drawerOpen) {
      tl.play();
    } else if (window.scrollY < 32) {
      tl.reverse();
    }
  }, [drawerOpen, isHome]);

  useEffect(() => {
    restoreFocusRef.current = false;
    setDrawerOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (!drawerOpen) return;
    restoreFocusRef.current = true;
    const previouslyFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    pause();

    const rafId = requestAnimationFrame(() => {
      drawerCloseBtnRef.current?.focus({ preventScroll: true });
    });

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDrawerOpen(false);
        return;
      }
      if (e.key === 'Tab' && drawerRef.current) {
        const focusable = drawerRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        );
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (!first || !last) return;

        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('keydown', onKey);
    return () => {
      cancelAnimationFrame(rafId);
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', onKey);
      resume();
      if (restoreFocusRef.current) {
        previouslyFocused?.focus({ preventScroll: true });
      }
    };
  }, [drawerOpen, pause, resume]);

  const navItems: NavItem[] = [
    { label: 'Rooms & Suites', to: '/rooms' },
    { label: 'Experiences', to: '/#experiences', hashTarget: '#experiences' },
    { label: 'My Stays', to: '/bookings' },
    { label: user?.role === 'admin' ? 'Management' : 'Staff', to: '/admin' },
  ];

  const handleLogout = async () => {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await logout();
      navigate('/');
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <>
      {/* Full-viewport-width scroll progress hairline at absolute top edge */}
      <div
        ref={progressRef}
        aria-hidden="true"
        className={`no-print pointer-events-none fixed inset-x-0 top-0 z-50 h-[2px] origin-left ${
          inverted ? 'bg-porcelain/80' : 'bg-terracotta'
        }`}
        style={{ transform: 'scaleX(0)' }}
      />

      {/* Full-width flush sticky header (70px mobile / 84px desktop, zero outer margin/radius) */}
      <header className="no-print fixed inset-x-0 top-0 z-40 h-[70px] w-full lg:h-[84px]">
        {/* Animated solid warm ivory background layer (prevents content showing through) */}
        <div
          ref={headerBgRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 border-b border-limestone bg-porcelain shadow-[0_8px_28px_-18px_rgba(14,36,51,0.16)]"
          style={{ opacity: isHome ? 0 : 1 }}
        />

        {/* Subtle transparent-hero hairline (fades out as ivory surface fades in) */}
        <div
          ref={heroHairlineRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-white/15"
          style={{ opacity: isHome ? 1 : 0 }}
        />

        {/* Consistent page-aligned inner gutters with three independent balanced groups */}
        <div className="editorial-container relative flex h-full items-center justify-between gap-3 lg:grid lg:grid-cols-[1fr_auto_1fr] lg:gap-6">
          {/* Group 1: Independent Logo (Left) */}
          <div className="flex shrink-0 items-center justify-start">
            <Link
              to="/"
              aria-label="Aurelia Grand Hotel home"
              className="inline-flex shrink-0 items-center whitespace-nowrap bg-transparent"
            >
              <BrandLogo
                tone={inverted ? 'white' : 'dark'}
                whiteLayerRef={logoWhiteRef}
                darkLayerRef={logoDarkRef}
                managedCrossfade
                animateEntrance={isHome}
                sizeClassName="h-[26px] min-[360px]:h-[30px] sm:h-[32px] lg:h-[42px]"
              />
            </Link>
          </div>

          {/* Group 2: Center Navigation Capsule ONLY (Desktop lg+) */}
          <nav
            aria-label="Primary"
            className="relative hidden h-[46px] items-center justify-center rounded-full px-6 lg:flex lg:gap-5 xl:gap-7"
          >
            {/* Dedicated capsule background + border layer (transparent at top -> subtle pill on scroll) */}
            <div
              ref={capsuleBgRef}
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 rounded-full border border-limestone bg-[#ECE9E1]/90 shadow-[inset_0_1px_0_rgba(255,255,255,0.65)]"
              style={{ opacity: isHome ? 0 : 1 }}
            />

            {navItems.map((item) => {
              if (item.hashTarget) {
                return (
                  <a
                    key={item.to}
                    href={item.to}
                    onClick={(e) => {
                      e.preventDefault();
                      if (isHome) {
                        scrollTo(item.hashTarget ?? '#experiences', false);
                      } else {
                        navigate(item.to);
                      }
                    }}
                    className={`group relative z-10 whitespace-nowrap py-1 text-[11px] font-medium uppercase tracking-[0.16em] transition-colors duration-300 ease-out ${
                      inverted
                        ? 'text-porcelain/90 hover:text-white'
                        : 'text-slateink hover:text-ocean'
                    }`}
                  >
                    {item.label}
                    <span
                      aria-hidden="true"
                      className={`absolute inset-x-0 -bottom-0.5 h-px origin-left scale-x-0 transition-transform duration-300 group-hover:scale-x-100 ${
                        inverted ? 'bg-porcelain' : 'bg-terracotta'
                      }`}
                    />
                  </a>
                );
              }

              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `group relative z-10 whitespace-nowrap py-1 text-[11px] font-medium uppercase tracking-[0.16em] transition-colors duration-300 ease-out ${
                      inverted
                        ? isActive
                          ? 'text-white'
                          : 'text-porcelain/90 hover:text-white'
                        : isActive
                          ? 'text-ocean'
                          : 'text-slateink hover:text-ocean'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      {item.label}
                      {isActive ? (
                        <motion.span
                          layoutId="nav-active"
                          transition={{ type: 'spring', stiffness: 420, damping: 36 }}
                          aria-hidden="true"
                          className={`absolute inset-x-0 -bottom-0.5 h-px ${
                            inverted ? 'bg-porcelain' : 'bg-terracotta'
                          }`}
                        />
                      ) : (
                        <span
                          aria-hidden="true"
                          className={`absolute inset-x-0 -bottom-0.5 h-px origin-left scale-x-0 transition-transform duration-300 group-hover:scale-x-100 ${
                            inverted ? 'bg-porcelain' : 'bg-terracotta'
                          }`}
                        />
                      )}
                    </>
                  )}
                </NavLink>
              );
            })}
          </nav>

          {/* Group 3: Independent Right Actions (Desktop: Sign In + Reserve outside capsule) */}
          <div className="hidden shrink-0 items-center justify-end gap-4 lg:flex xl:gap-5">
            {user ? (
              <div className="flex items-center gap-2">
                <Link
                  to="/profile"
                  title="Account profile"
                  className={`inline-flex items-center gap-1.5 whitespace-nowrap border px-3 py-2 text-[11px] font-medium transition-[background-color,border-color,color] duration-300 ease-out ${
                    inverted
                      ? 'border-white/30 bg-white/10 text-porcelain hover:bg-white/20'
                      : 'border-limestone bg-chalk text-ocean hover:border-ocean'
                  }`}
                >
                  {user.role === 'admin' ? (
                    <ShieldCheck
                      className={`h-3.5 w-3.5 ${inverted ? 'text-sand' : 'text-terracotta'}`}
                      strokeWidth={1.5}
                      aria-hidden="true"
                    />
                  ) : (
                    <User className="h-3.5 w-3.5" strokeWidth={1.5} />
                  )}
                  <span className="max-w-[96px] truncate xl:max-w-[120px]">
                    {user.fullName.split(' ')[0]}
                  </span>
                </Link>
                <button
                  type="button"
                  disabled={signingOut}
                  onClick={() => void handleLogout()}
                  aria-label="Sign out"
                  title="Sign out"
                  className={`p-1.5 transition-colors duration-300 disabled:opacity-40 ${
                    inverted
                      ? 'text-porcelain/85 hover:text-white'
                      : 'text-slateink hover:text-ocean'
                  }`}
                >
                  <LogOut className="h-4 w-4" strokeWidth={1.5} />
                </button>
              </div>
            ) : (
              <Link
                to="/login"
                className={`whitespace-nowrap text-[11px] font-medium uppercase tracking-[0.16em] transition-colors duration-300 ease-out ${
                  inverted
                    ? 'text-porcelain/90 hover:text-white'
                    : 'text-slateink hover:text-ocean'
                }`}
              >
                Sign In
              </Link>
            )}

            <MagneticButton strength={0.18}>
              <Link
                to="/rooms"
                className={`inline-flex items-center justify-center whitespace-nowrap px-5 py-2.5 text-[11px] font-medium uppercase tracking-[0.16em] transition-[background-color,border-color,color] duration-300 ease-out ${
                  inverted
                    ? 'border border-porcelain/75 bg-transparent text-porcelain hover:bg-porcelain hover:text-ocean'
                    : 'border border-ocean bg-ocean text-porcelain hover:border-terracotta hover:bg-terracotta'
                }`}
              >
                Reserve
              </Link>
            </MagneticButton>
          </div>

          {/* Mobile Right Group: Reserve CTA + Hamburger (full-width compact sticky header) */}
          <div className="flex shrink-0 items-center gap-2 sm:gap-2.5 lg:hidden">
            <Link
              to="/rooms"
              className={`inline-flex h-9 items-center justify-center whitespace-nowrap px-3 text-[10.5px] font-medium uppercase tracking-[0.12em] transition-[background-color,border-color,color] duration-300 min-[360px]:px-3.5 min-[360px]:text-[11px] min-[360px]:tracking-[0.15em] ${
                inverted
                  ? 'border border-porcelain/75 bg-transparent text-porcelain hover:bg-porcelain hover:text-ocean'
                  : 'border border-ocean bg-ocean text-porcelain hover:border-terracotta hover:bg-terracotta'
              }`}
            >
              Reserve
            </Link>
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open navigation menu"
              aria-expanded={drawerOpen}
              className={`inline-flex h-9 w-9 shrink-0 items-center justify-center border transition-[background-color,border-color,color] duration-300 ${
                inverted
                  ? 'border-white/35 text-porcelain hover:bg-white/15'
                  : 'border-limestone text-ocean hover:bg-sand/60'
              }`}
            >
              <Menu className="h-4 w-4" strokeWidth={1.5} />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {drawerOpen && (
          <div
            className="no-print fixed inset-0 z-50 lg:hidden"
            role="dialog"
            aria-modal="true"
            aria-label="Navigation menu"
          >
            <motion.div
              data-lenis-prevent
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.22 }}
              className="absolute inset-0 bg-ocean-deep/60 backdrop-blur-[2px]"
              onClick={() => setDrawerOpen(false)}
              aria-hidden="true"
            />
            <motion.aside
              ref={drawerRef}
              data-lenis-prevent
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', stiffness: 320, damping: 34 }}
              className="absolute inset-y-0 right-0 flex w-full max-w-xs flex-col border-l border-limestone bg-porcelain p-6 shadow-floating"
            >
              <div className="flex items-center justify-between border-b border-limestone pb-5">
                <BrandLogo variant="monogram" tone="dark" sizeClassName="h-[34px]" />
                <button
                  ref={drawerCloseBtnRef}
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Close navigation menu"
                  className="p-2 text-slateink hover:bg-sand/70 hover:text-ocean"
                >
                  <X className="h-5 w-5" strokeWidth={1.5} />
                </button>
              </div>

              <nav aria-label="Mobile" className="mt-6 flex flex-col divide-y divide-limestone/70">
                <NavLink
                  to="/"
                  end
                  className={({ isActive }) =>
                    `py-3.5 font-serif text-2xl transition-colors ${
                      isActive
                        ? 'italic text-terracotta-text'
                        : 'text-ocean hover:text-terracotta-text'
                    }`
                  }
                >
                  Sanctuary Home
                </NavLink>
                {navItems.map((item) =>
                  item.hashTarget ? (
                    <a
                      key={item.to}
                      href={item.to}
                      onClick={(e) => {
                        e.preventDefault();
                        setDrawerOpen(false);
                        if (isHome) {
                          window.setTimeout(
                            () => scrollTo(item.hashTarget ?? '#experiences', false),
                            150,
                          );
                        } else {
                          navigate(item.to);
                        }
                      }}
                      className="py-3.5 font-serif text-2xl text-ocean transition-colors hover:text-terracotta-text"
                    >
                      {item.label}
                    </a>
                  ) : (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      className={({ isActive }) =>
                        `py-3.5 font-serif text-2xl transition-colors ${
                          isActive
                            ? 'italic text-terracotta-text'
                            : 'text-ocean hover:text-terracotta-text'
                        }`
                      }
                    >
                      {item.label}
                    </NavLink>
                  ),
                )}
              </nav>

              <div className="mt-auto space-y-3 border-t border-limestone pt-5">
                {user ? (
                  <>
                    <Link
                      to="/profile"
                      className="block pb-1 transition-colors hover:text-terracotta-text"
                    >
                      <p className="text-xs font-medium text-ocean">{user.fullName}</p>
                      <p className="truncate text-xs text-slateink">{user.email}</p>
                      <p className="mt-1 text-[11px] uppercase tracking-[0.16em] text-terracotta-text">
                        {user.role === 'admin' ? 'Staff Administrator' : 'Guest Account'}
                      </p>
                    </Link>
                    <Link to="/profile" className="btn-secondary w-full">
                      <User className="h-4 w-4" strokeWidth={1.5} />
                      Account Profile
                    </Link>
                    <button
                      type="button"
                      disabled={signingOut}
                      onClick={() => void handleLogout()}
                      className="btn-secondary w-full disabled:opacity-50"
                    >
                      <LogOut className="h-4 w-4" strokeWidth={1.5} />
                      {signingOut ? 'Signing Out...' : 'Sign Out'}
                    </button>
                  </>
                ) : (
                  <Link to="/login" className="btn-secondary w-full">
                    Sign In / Register
                  </Link>
                )}
                <Link to="/rooms" className="btn-primary w-full">
                  Reserve a Residence
                </Link>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
