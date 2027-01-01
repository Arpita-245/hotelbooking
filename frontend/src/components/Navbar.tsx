import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  CalendarCheck2,
  ChevronDown,
  LogOut,
  Menu,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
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
 * Full-width coastal header with scroll-triggered center navigation capsule,
 * dedicated outlined Sign In button, and animated account dropdown menu.
 */
export function Navbar() {
  const { user, logout } = useAuth();
  const { scrollTo, pause, resume } = useSmoothScroll();
  const location = useLocation();
  const navigate = useNavigate();
  const prefersReduced = usePrefersReducedMotion();

  const isHome = location.pathname === '/';

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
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
  const accountMenuRef = useRef<HTMLDivElement>(null);
  const accountTriggerRef = useRef<HTMLButtonElement>(null);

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

      const tl = gsap.timeline({
        paused: true,
        defaults: { duration: prefersReduced ? 0 : 0.45, ease: 'power3.out' },
      });

      if (headerBg) {
        tl.fromTo(headerBg, { opacity: 0 }, { opacity: 1 }, 0);
      }
      if (heroHairline) {
        tl.fromTo(heroHairline, { opacity: 1 }, { opacity: 0 }, 0);
      }
      if (capsuleBg) {
        tl.fromTo(capsuleBg, { opacity: 0, scale: 0.96 }, { opacity: 1, scale: 1 }, 0);
      }
      if (logoWhite && logoDark) {
        tl.fromTo(logoWhite, { opacity: isHome ? 1 : 0 }, { opacity: 0 }, 0);
        tl.fromTo(logoDark, { opacity: isHome ? 0 : 1 }, { opacity: 1 }, 0);
      }

      tl.progress(startScrolled ? 1 : 0);
      tlRef.current = tl;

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
    setAccountMenuOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (!accountMenuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (accountMenuRef.current && !accountMenuRef.current.contains(e.target as Node)) {
        setAccountMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setAccountMenuOpen(false);
        accountTriggerRef.current?.focus({ preventScroll: true });
        return;
      }
      if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && accountMenuRef.current) {
        const items = Array.from(
          accountMenuRef.current.querySelectorAll<HTMLElement>('[role="menuitem"]'),
        );
        if (items.length === 0) return;
        e.preventDefault();
        const currentIndex = items.indexOf(document.activeElement as HTMLElement);
        const delta = e.key === 'ArrowDown' ? 1 : -1;
        const nextIndex =
          currentIndex === -1
            ? delta === 1
              ? 0
              : items.length - 1
            : (currentIndex + delta + items.length) % items.length;
        items[nextIndex]?.focus();
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [accountMenuOpen]);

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
  ];

  const handleLogout = async () => {
    if (signingOut) return;
    setSigningOut(true);
    setAccountMenuOpen(false);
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
          inverted ? 'bg-champagne' : 'bg-teal'
        }`}
        style={{ transform: 'scaleX(0)' }}
      />

      {/* Full-width flush sticky header (72px mobile / 84px desktop) */}
      <header className={`no-print fixed inset-x-0 top-0 z-40 h-[72px] w-full lg:h-[84px] ${inverted ? 'bg-ocean-deep/0 [&_:focus-visible]:outline-champagne' : ''}`}>
        <div
          ref={headerBgRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 border-b border-limestone bg-white/95 backdrop-blur-md shadow-[0_8px_28px_-18px_rgba(11,31,51,0.16)]"
          style={{ opacity: isHome ? 0 : 1 }}
        />

        <div
          ref={heroHairlineRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-white/15"
          style={{ opacity: isHome ? 1 : 0 }}
        />

        <div className="editorial-container relative flex h-full items-center justify-between gap-3 lg:grid lg:grid-cols-[1fr_auto_1fr] lg:gap-6">
          {/* Group 1: Original Logo Left */}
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
                sizeClassName="h-[28px] min-[360px]:h-[32px] lg:h-[42px]"
              />
            </Link>
          </div>

          {/* Group 2: Center Navigation Capsule ONLY (Desktop lg+) */}
          <nav
            aria-label="Primary"
            className="relative hidden h-[46px] items-center justify-center rounded-full px-6 lg:flex lg:gap-6 xl:gap-8"
          >
            <div
              ref={capsuleBgRef}
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 rounded-full border border-limestone bg-mist/90"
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
                    className={`group relative z-10 whitespace-nowrap py-1 text-[13px] font-medium transition-colors duration-200 ${
                      inverted ? 'text-white/90 hover:text-white' : 'text-slateink hover:text-ocean'
                    }`}
                  >
                    {item.label}
                    <span
                      aria-hidden="true"
                      className={`absolute inset-x-0 -bottom-0.5 h-[1.5px] origin-left scale-x-0 transition-transform duration-300 group-hover:scale-x-100 ${
                        inverted ? 'bg-champagne' : 'bg-teal'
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
                    `group relative z-10 whitespace-nowrap py-1 text-[13px] font-medium transition-colors duration-200 ${
                      inverted
                        ? isActive
                          ? 'text-white'
                          : 'text-white/90 hover:text-white'
                        : isActive
                          ? 'text-ocean font-semibold'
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
                          className={`absolute inset-x-0 -bottom-0.5 h-[2px] rounded-full ${
                            inverted ? 'bg-champagne' : 'bg-teal'
                          }`}
                        />
                      ) : (
                        <span
                          aria-hidden="true"
                          className={`absolute inset-x-0 -bottom-0.5 h-[1.5px] origin-left scale-x-0 transition-transform duration-300 group-hover:scale-x-100 ${
                            inverted ? 'bg-champagne' : 'bg-teal'
                          }`}
                        />
                      )}
                    </>
                  )}
                </NavLink>
              );
            })}
          </nav>

          {/* Group 3: Account Button / Dropdown + Primary Reserve CTA */}
          <div className="hidden shrink-0 items-center justify-end gap-3 lg:flex">
            {user ? (
              <div
                ref={accountMenuRef}
                className="relative"
                onBlur={(e) => {
                  if (
                    accountMenuOpen &&
                    e.relatedTarget instanceof Node &&
                    !e.currentTarget.contains(e.relatedTarget)
                  ) {
                    setAccountMenuOpen(false);
                  }
                }}
              >
                <button
                  ref={accountTriggerRef}
                  type="button"
                  onClick={() => setAccountMenuOpen((o) => !o)}
                  onKeyDown={(e) => {
                    if (e.key === 'ArrowDown' && !accountMenuOpen) {
                      e.preventDefault();
                      setAccountMenuOpen(true);
                      requestAnimationFrame(() => {
                        accountMenuRef.current
                          ?.querySelector<HTMLElement>('[role="menuitem"]')
                          ?.focus();
                      });
                    }
                  }}
                  aria-expanded={accountMenuOpen}
                  aria-haspopup="menu"
                  className={`inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-xl border px-3.5 text-sm font-medium transition-all duration-200 ${
                    inverted
                      ? 'border-white/35 bg-white/10 text-white hover:bg-white/20'
                      : 'border-limestone bg-white text-ocean hover:border-teal/50 hover:bg-mist/60'
                  }`}
                >
                  <span
                    className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold ${
                      inverted ? 'bg-white/20 text-white' : 'bg-teal-soft text-teal-text'
                    }`}
                  >
                    {user.fullName.charAt(0).toUpperCase()}
                  </span>
                  <span className="max-w-[100px] truncate">{user.fullName.split(' ')[0]}</span>
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition-transform duration-200 ${
                      accountMenuOpen ? 'rotate-180' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>

                <AnimatePresence>
                  {accountMenuOpen && (
                    <motion.div
                      role="menu"
                      initial={{ opacity: 0, y: 6, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 4, scale: 0.98 }}
                      transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                      className="absolute right-0 top-full mt-2 w-60 overflow-hidden rounded-2xl border border-limestone bg-white p-1.5 shadow-floating"
                    >
                      <div className="border-b border-limestone px-3 py-2.5">
                        <p className="truncate text-sm font-semibold text-ocean">{user.fullName}</p>
                        <p className="truncate text-xs text-slateink">{user.email}</p>
                      </div>

                      <div className="py-1">
                        <Link
                          role="menuitem"
                          to="/profile"
                          className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-ocean transition-colors hover:bg-mist"
                        >
                          <User className="h-4 w-4 text-teal" strokeWidth={1.7} aria-hidden="true" />
                          My Profile
                        </Link>
                        <Link
                          role="menuitem"
                          to="/bookings"
                          className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-ocean transition-colors hover:bg-mist"
                        >
                          <CalendarCheck2
                            className="h-4 w-4 text-teal"
                            strokeWidth={1.7}
                            aria-hidden="true"
                          />
                          My Stays
                        </Link>
                        {user.role === 'admin' && (
                          <Link
                            role="menuitem"
                            to="/admin"
                            className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-ocean transition-colors hover:bg-mist"
                          >
                            <ShieldCheck
                              className="h-4 w-4 text-champagne-text"
                              strokeWidth={1.7}
                              aria-hidden="true"
                            />
                            Staff Portal
                          </Link>
                        )}
                      </div>

                      <div className="border-t border-limestone pt-1">
                        <button
                          type="button"
                          role="menuitem"
                          disabled={signingOut}
                          onClick={() => void handleLogout()}
                          className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm font-medium text-cancelled-ink transition-colors hover:bg-cancelled-bg disabled:opacity-50"
                        >
                          <LogOut className="h-4 w-4" strokeWidth={1.7} aria-hidden="true" />
                          {signingOut ? 'Signing out...' : 'Sign Out'}
                        </button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ) : (
              <Link
                to="/login"
                className={`inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-xl border px-4 text-sm font-medium transition-all duration-200 ${
                  inverted
                    ? 'border-white/40 bg-white/5 text-white hover:border-white hover:bg-white/15'
                    : 'border-ocean/20 bg-white text-ocean hover:border-teal hover:bg-teal-soft'
                }`}
              >
                <User className="h-4 w-4" strokeWidth={1.7} aria-hidden="true" />
                Sign In
              </Link>
            )}

            <MagneticButton strength={0.14}>
              <Link
                to="/rooms"
                className={`inline-flex h-10 items-center justify-center whitespace-nowrap rounded-xl px-5 text-sm font-semibold transition-all duration-200 ${
                  inverted
                    ? 'bg-white text-ocean hover:bg-champagne hover:text-ocean'
                    : 'bg-ocean text-white shadow-sm hover:bg-teal'
                }`}
              >
                Reserve
              </Link>
            </MagneticButton>
          </div>

          {/* Mobile Right Controls */}
          <div className="flex shrink-0 items-center gap-2 sm:gap-2.5 lg:hidden">
            <Link
              to="/rooms"
              className={`inline-flex h-9 items-center justify-center whitespace-nowrap rounded-xl px-3.5 text-xs font-semibold transition-all duration-200 ${
                inverted
                  ? 'bg-white text-ocean hover:bg-champagne'
                  : 'bg-ocean text-white hover:bg-teal'
              }`}
            >
              Reserve
            </Link>
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open navigation menu"
              aria-expanded={drawerOpen}
              className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition-all duration-200 ${
                inverted
                  ? 'border-white/40 text-white hover:bg-white/15'
                  : 'border-limestone bg-white text-ocean hover:bg-mist'
              }`}
            >
              <Menu className="h-4 w-4" strokeWidth={1.7} aria-hidden="true" />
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
              className="absolute inset-0 bg-ocean-deep/65 backdrop-blur-[3px]"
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
              className="absolute inset-y-0 right-0 flex w-full max-w-xs flex-col overflow-y-auto border-l border-limestone bg-porcelain p-6 shadow-floating"
            >
              <div className="flex items-center justify-between border-b border-limestone pb-5">
                <BrandLogo variant="monogram" tone="dark" sizeClassName="h-[34px]" />
                <button
                  ref={drawerCloseBtnRef}
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Close navigation menu"
                  className="rounded-xl p-2 text-slateink hover:bg-mist hover:text-ocean"
                >
                  <X className="h-5 w-5" strokeWidth={1.7} aria-hidden="true" />
                </button>
              </div>

              <nav aria-label="Mobile" className="mt-5 flex flex-col gap-1">
                <NavLink
                  to="/"
                  end
                  className={({ isActive }) =>
                    `rounded-xl px-3.5 py-3 text-base font-medium transition-colors ${
                      isActive ? 'bg-teal-soft text-teal-text' : 'text-ocean hover:bg-mist'
                    }`
                  }
                >
                  Home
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
                      className="rounded-xl px-3.5 py-3 text-base font-medium text-ocean transition-colors hover:bg-mist"
                    >
                      {item.label}
                    </a>
                  ) : (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      className={({ isActive }) =>
                        `rounded-xl px-3.5 py-3 text-base font-medium transition-colors ${
                          isActive ? 'bg-teal-soft text-teal-text' : 'text-ocean hover:bg-mist'
                        }`
                      }
                    >
                      {item.label}
                    </NavLink>
                  ),
                )}
              </nav>

              <div className="mt-auto space-y-2.5 border-t border-limestone pt-5">
                {user ? (
                  <>
                    <div className="rounded-xl border border-limestone bg-white p-3.5">
                      <p className="text-sm font-semibold text-ocean">{user.fullName}</p>
                      <p className="truncate text-xs text-slateink">{user.email}</p>
                    </div>
                    <Link to="/profile" className="btn-secondary w-full py-2.5">
                      <User className="h-4 w-4" strokeWidth={1.7} aria-hidden="true" />
                      My Profile
                    </Link>
                    {user.role === 'admin' && (
                      <Link to="/admin" className="btn-secondary w-full py-2.5">
                        <ShieldCheck className="h-4 w-4" strokeWidth={1.7} aria-hidden="true" />
                        Staff Portal
                      </Link>
                    )}
                    <button
                      type="button"
                      disabled={signingOut}
                      onClick={() => void handleLogout()}
                      className="btn-danger w-full py-2.5"
                    >
                      <LogOut className="h-4 w-4" strokeWidth={1.7} aria-hidden="true" />
                      {signingOut ? 'Signing out...' : 'Sign Out'}
                    </button>
                  </>
                ) : (
                  <Link to="/login" className="btn-secondary w-full py-2.5">
                    <User className="h-4 w-4" strokeWidth={1.7} aria-hidden="true" />
                    Sign In
                  </Link>
                )}
                <Link to="/rooms" className="btn-primary w-full py-2.5">
                  Reserve a Room
                </Link>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
