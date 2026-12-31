import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { LogOut, Menu, ShieldCheck, User, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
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

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false,
  );

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e: MediaQueryListEvent) => setReduced(e.matches);
    setReduced(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return reduced;
}

export function Navbar() {
  const { user, logout } = useAuth();
  const { scrollTo } = useSmoothScroll();
  const location = useLocation();
  const navigate = useNavigate();
  const prefersReduced = usePrefersReducedMotion();

  const isHome = location.pathname === '/';

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const [porcelainReady, setPorcelainReady] = useState(!isHome);

  const shellRef = useRef<HTMLDivElement>(null);
  const logoRef = useRef<HTMLSpanElement>(null);
  const progressRef = useRef<HTMLDivElement>(null);
  const drawerRef = useRef<HTMLElement>(null);
  const drawerCloseBtnRef = useRef<HTMLButtonElement>(null);

  // Flip dark ink once the porcelain capsule crosses ~42% fill so text never washes out.
  const inverted = isHome && !porcelainReady && !drawerOpen;

  useEffect(() => {
    const shell = shellRef.current;
    const logoEl = logoRef.current;
    const progress = progressRef.current;
    if (!shell) return;

    // Reset baseline when route changes
    const alreadyScrolled = window.scrollY >= 34;
    setIsScrolled(alreadyScrolled);
    setPorcelainReady(!isHome || alreadyScrolled);

    // Ensure logo color matches route baseline immediately on route switch
    if (logoEl) {
      gsap.set(logoEl, {
        color: isHome && !alreadyScrolled ? '#FFFFFF' : '#1C1917',
      });
    }

    let stReduced: ScrollTrigger | null = null;
    let ctx: gsap.Context | null = null;

    if (prefersReduced) {
      stReduced = ScrollTrigger.create({
        start: 34,
        end: 'max',
        onEnter: () => {
          setIsScrolled(true);
          setPorcelainReady(true);
          if (logoEl) gsap.set(logoEl, { color: '#1C1917' });
        },
        onLeaveBack: () => {
          setIsScrolled(false);
          setPorcelainReady(!isHome);
          if (logoEl) gsap.set(logoEl, { color: isHome ? '#FFFFFF' : '#1C1917' });
        },
      });
    } else {
      ctx = gsap.context(() => {
        if (progress) {
          gsap.fromTo(
            progress,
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

        const mm = gsap.matchMedia();
        // Single ScrollTrigger drives floating capsule geometry + synchronized logo color transition
        mm.add('(min-width: 1024px)', () => {
          const pillMaxW = `${Math.min(1120, window.innerWidth - 48)}px`;
          const tl = gsap.timeline({
            scrollTrigger: {
              trigger: document.documentElement,
              start: 'top top',
              end: '+=68',
              scrub: 0.2,
              onUpdate: (self) => {
                const ready = !isHome || self.progress >= 0.35;
                setPorcelainReady(ready);
                setIsScrolled(self.progress >= 0.35);
              },
            },
          });

          tl.fromTo(
            shell,
            {
              y: 0,
              maxWidth: '100%',
              borderRadius: 0,
              paddingLeft: 32,
              paddingRight: 32,
              height: 84,
              backgroundColor: isHome
                ? 'rgba(14, 36, 51, 0)'
                : 'rgba(247, 246, 242, 0.96)',
              borderColor: isHome
                ? 'rgba(255, 255, 255, 0.16)'
                : 'rgba(227, 223, 213, 1)',
              boxShadow: '0 0 0 0 rgba(14, 36, 51, 0)',
            },
            {
              y: 14,
              maxWidth: pillMaxW,
              borderRadius: 9999,
              paddingLeft: 26,
              paddingRight: 20,
              height: 64,
              backgroundColor: 'rgba(247, 246, 242, 0.96)',
              borderColor: 'rgba(227, 223, 213, 1)',
              boxShadow: '0 14px 40px -18px rgba(14, 36, 51, 0.24)',
              duration: 1,
              ease: 'none',
            },
            0,
          );

          if (logoEl) {
            tl.fromTo(
              logoEl,
              { color: isHome ? '#FFFFFF' : '#1C1917' },
              { color: '#1C1917', duration: 0.55, ease: 'none' },
              0,
            );
          }
        });

        mm.add('(max-width: 1023px)', () => {
          const tl = gsap.timeline({
            scrollTrigger: {
              trigger: document.documentElement,
              start: 'top top',
              end: '+=64',
              scrub: 0.2,
              onUpdate: (self) => {
                const ready = !isHome || self.progress >= 0.35;
                setPorcelainReady(ready);
                setIsScrolled(self.progress >= 0.35);
              },
            },
          });

          tl.fromTo(
            shell,
            {
              y: 0,
              maxWidth: '100%',
              borderRadius: 0,
              paddingLeft: 20,
              paddingRight: 20,
              height: 70,
              backgroundColor: isHome
                ? 'rgba(14, 36, 51, 0)'
                : 'rgba(247, 246, 242, 0.96)',
              borderColor: isHome
                ? 'rgba(255, 255, 255, 0.14)'
                : 'rgba(227, 223, 213, 1)',
              boxShadow: '0 0 0 0 rgba(14, 36, 51, 0)',
            },
            {
              y: 10,
              maxWidth: '94%',
              borderRadius: 9999,
              paddingLeft: 18,
              paddingRight: 14,
              height: 58,
              backgroundColor: 'rgba(247, 246, 242, 0.96)',
              borderColor: 'rgba(227, 223, 213, 1)',
              boxShadow: '0 12px 30px -18px rgba(14, 36, 51, 0.26)',
              duration: 1,
              ease: 'none',
            },
            0,
          );

          if (logoEl) {
            tl.fromTo(
              logoEl,
              { color: isHome ? '#FFFFFF' : '#1C1917' },
              { color: '#1C1917', duration: 0.55, ease: 'none' },
              0,
            );
          }
        });
      }, shell);
    }

    return () => {
      stReduced?.kill();
      ctx?.revert();
    };
  }, [isHome, prefersReduced]);

  // Smoothly transition logo color when mobile drawer toggles on top of dark hero
  useEffect(() => {
    const logoEl = logoRef.current;
    if (!logoEl || !isHome) return;
    if (drawerOpen) {
      gsap.to(logoEl, {
        color: '#1C1917',
        duration: prefersReduced ? 0 : 0.28,
        ease: 'power2.out',
      });
    } else if (!porcelainReady) {
      gsap.to(logoEl, {
        color: '#FFFFFF',
        duration: prefersReduced ? 0 : 0.28,
        ease: 'power2.out',
      });
    }
  }, [drawerOpen, isHome, porcelainReady, prefersReduced]);

  useEffect(() => {
    setDrawerOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (!drawerOpen) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    document.body.style.overflow = 'hidden';

    requestAnimationFrame(() => {
      drawerCloseBtnRef.current?.focus();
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
      document.body.style.overflow = '';
      document.removeEventListener('keydown', onKey);
      previouslyFocused?.focus();
    };
  }, [drawerOpen]);

  const navItems: NavItem[] = [
    { label: 'Rooms & Suites', to: '/rooms' },
    { label: 'Experiences', to: '/#experiences', hashTarget: '#experiences' },
    { label: 'My Stays', to: '/bookings' },
    { label: user?.role === 'admin' ? 'Management' : 'Staff', to: '/admin' },
  ];

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  // Only toggle geometry via Tailwind in reduced-motion mode so GSAP exclusively owns shell sizing/offset.
  const baselineShellClasses = prefersReduced
    ? isScrolled
      ? 'translate-y-2.5 lg:translate-y-3.5 h-[58px] lg:h-[64px] max-w-[94%] lg:max-w-[1120px] rounded-full border-limestone bg-porcelain/95 px-4 lg:px-6 shadow-capsule'
      : isHome
        ? 'h-[70px] lg:h-[84px] max-w-full border-white/15 bg-transparent px-5 lg:px-8 xl:px-12'
        : 'h-[70px] lg:h-[84px] max-w-full border-limestone bg-porcelain/95 px-5 lg:px-8 xl:px-12'
    : isHome
      ? 'h-[70px] lg:h-[84px] max-w-full border-white/15 bg-transparent px-5 lg:px-8 xl:px-12'
      : 'h-[70px] lg:h-[84px] max-w-full border-limestone bg-porcelain/95 px-5 lg:px-8 xl:px-12';

  return (
    <>
      <header className="no-print pointer-events-none fixed inset-x-0 top-0 z-40 flex justify-center px-0">
        <div
          ref={shellRef}
          className={`pointer-events-auto relative mx-auto flex w-full items-center justify-between gap-3 overflow-hidden border transition-[backdrop-filter] duration-200 ${baselineShellClasses} ${
            porcelainReady || !isHome ? 'backdrop-blur-md' : 'backdrop-blur-none'
          }`}
        >
          {/* Logo Segment */}
          <div
            className={`flex shrink-0 items-center lg:border-r lg:pr-5 xl:pr-7 transition-colors duration-200 ${
              isScrolled
                ? 'border-transparent'
                : inverted
                  ? 'border-white/15'
                  : 'border-limestone'
            }`}
          >
            <Link to="/" aria-label="Aurelia Grand Hotel home" className="inline-flex shrink-0 items-center bg-transparent">
              <BrandLogo
                ref={logoRef}
                tone={inverted ? 'white' : 'charcoal'}
                compact={isScrolled}
                animateEntrance
              />
            </Link>
          </div>

          {/* Center Architectural Navigation */}
          <nav aria-label="Primary" className="hidden items-center lg:flex lg:gap-4 xl:gap-7">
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
                    className={`group relative whitespace-nowrap py-1 text-[10.5px] font-medium uppercase tracking-[0.17em] transition-colors duration-200 xl:text-[10px] xl:tracking-[0.2em] ${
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
                    `group relative whitespace-nowrap py-1 text-[10.5px] font-medium uppercase tracking-[0.17em] transition-colors duration-200 xl:text-[10px] xl:tracking-[0.2em] ${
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

          {/* Right Auth & Reserve Segment */}
          <div
            className={`hidden shrink-0 items-center lg:flex lg:gap-3 lg:border-l lg:pl-5 xl:gap-4 xl:pl-7 transition-colors duration-200 ${
              isScrolled
                ? 'border-transparent'
                : inverted
                  ? 'border-white/15'
                  : 'border-limestone'
            }`}
          >
            {user ? (
              <div className="flex items-center gap-2">
                <Link
                  to={user.role === 'admin' ? '/admin' : '/bookings'}
                  className={`inline-flex items-center gap-1.5 whitespace-nowrap border px-2.5 py-1.5 text-[11px] font-medium transition-colors duration-200 ${
                    isScrolled ? 'rounded-full' : 'rounded-none'
                  } ${
                    inverted
                      ? 'border-white/30 bg-white/10 text-porcelain hover:bg-white/20'
                      : 'border-limestone bg-chalk text-ocean hover:border-ocean'
                  }`}
                >
                  {user.role === 'admin' ? (
                    <ShieldCheck className="h-3.5 w-3.5 text-terracotta" />
                  ) : (
                    <User className="h-3.5 w-3.5" />
                  )}
                  <span className="max-w-[84px] truncate xl:max-w-[110px]">
                    {user.fullName.split(' ')[0]}
                  </span>
                </Link>
                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  aria-label="Sign out"
                  title="Sign out"
                  className={`p-1.5 transition-colors ${
                    inverted
                      ? 'text-porcelain/85 hover:text-white'
                      : 'text-slateink hover:text-ocean'
                  }`}
                >
                  <LogOut className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <Link
                to="/login"
                className={`whitespace-nowrap text-[10.5px] font-medium uppercase tracking-[0.17em] transition-colors duration-200 xl:text-[10px] xl:tracking-[0.2em] ${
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
                className={`inline-flex items-center justify-center whitespace-nowrap px-4 py-2 text-[10.5px] font-medium uppercase tracking-[0.17em] transition-all duration-200 xl:px-5 xl:py-2.5 xl:text-[10px] xl:tracking-[0.2em] ${
                  isScrolled ? 'rounded-full' : 'rounded-none'
                } ${
                  inverted
                    ? 'border border-porcelain/75 bg-transparent text-porcelain hover:bg-porcelain hover:text-ocean'
                    : 'bg-ocean text-porcelain hover:bg-terracotta'
                }`}
              >
                Reserve
              </Link>
            </MagneticButton>
          </div>

          {/* Mobile Drawer Trigger */}
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Open navigation menu"
            aria-expanded={drawerOpen}
            className={`inline-flex h-9 w-9 shrink-0 items-center justify-center border transition-colors lg:hidden ${
              isScrolled ? 'rounded-full' : 'rounded-none'
            } ${
              inverted
                ? 'border-white/35 text-porcelain hover:bg-white/15'
                : 'border-limestone text-ocean hover:bg-sand/60'
            }`}
          >
            <Menu className="h-4 w-4" />
          </button>

          {/* Integrated Hairline Scroll Progress Bar */}
          <div
            ref={progressRef}
            aria-hidden="true"
            className={`pointer-events-none absolute bottom-0 h-[1.5px] origin-left ${
              isScrolled ? 'left-6 right-6' : 'inset-x-0'
            } ${inverted ? 'bg-porcelain/65' : 'bg-terracotta'}`}
            style={{ transform: 'scaleX(0)' }}
          />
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
                <BrandLogo
                  variant="monogram"
                  tone="charcoal"
                  sizeClassName="h-[34px]"
                />
                <button
                  ref={drawerCloseBtnRef}
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Close navigation menu"
                  className="p-2 text-slateink hover:bg-sand/70 hover:text-ocean"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <nav aria-label="Mobile" className="mt-8 flex flex-col divide-y divide-limestone/70">
                <NavLink
                  to="/"
                  end
                  className={({ isActive }) =>
                    `py-4 font-serif text-2xl transition-colors ${
                      isActive ? 'italic text-terracotta-text' : 'text-ocean hover:text-terracotta-text'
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
                      className="py-4 font-serif text-2xl text-ocean transition-colors hover:text-terracotta-text"
                    >
                      {item.label}
                    </a>
                  ) : (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      className={({ isActive }) =>
                        `py-4 font-serif text-2xl transition-colors ${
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

              <div className="mt-auto space-y-3 border-t border-limestone pt-6">
                {user ? (
                  <>
                    <div className="pb-1">
                      <p className="text-xs font-medium text-ocean">{user.fullName}</p>
                      <p className="truncate text-xs text-slateink">{user.email}</p>
                      <p className="mt-1 text-[10px] uppercase tracking-[0.18em] text-terracotta-text">
                        {user.role === 'admin' ? 'Staff Administrator' : 'Guest Account'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleLogout()}
                      className="btn-secondary w-full"
                    >
                      <LogOut className="h-4 w-4" />
                      Sign Out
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
