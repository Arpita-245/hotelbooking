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

export function Navbar() {
  const { user, logout } = useAuth();
  const { scrollTo } = useSmoothScroll();
  const location = useLocation();
  const navigate = useNavigate();

  const isHome = location.pathname === '/';

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);

  const shellRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef<HTMLDivElement>(null);
  const drawerRef = useRef<HTMLElement>(null);
  const drawerCloseBtnRef = useRef<HTMLButtonElement>(null);

  const inverted = isHome && !isScrolled && !drawerOpen;

  // GSAP ScrollTrigger controls ONLY outer capsule geometry, surface tint, and progress bar.
  useEffect(() => {
    const shell = shellRef.current;
    const progress = progressRef.current;
    if (!shell) return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const applyCompactState = (scrolledNow: boolean) => {
      setIsScrolled(scrolledNow);
    };

    const stState = ScrollTrigger.create({
      start: 64,
      end: 'max',
      onEnter: () => applyCompactState(true),
      onLeaveBack: () => applyCompactState(false),
    });

    // Check immediately in case route mounts while already scrolled
    applyCompactState(window.scrollY > 64);

    let ctx: gsap.Context | null = null;
    if (!prefersReduced) {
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
        mm.add('(min-width: 1024px)', () => {
          gsap.fromTo(
            shell,
            {
              marginTop: 0,
              maxWidth: '100%',
              borderRadius: 0,
              paddingLeft: 48,
              paddingRight: 48,
              height: 82,
              backgroundColor: isHome
                ? 'rgba(14, 36, 51, 0)'
                : 'rgba(247, 246, 242, 0.92)',
              borderColor: isHome
                ? 'rgba(255, 255, 255, 0.16)'
                : 'rgba(227, 223, 213, 0.9)',
              boxShadow: '0 0 0 0 rgba(14, 36, 51, 0)',
            },
            {
              marginTop: 14,
              maxWidth: '1120px',
              borderRadius: 9999,
              paddingLeft: 28,
              paddingRight: 20,
              height: 60,
              backgroundColor: 'rgba(247, 246, 242, 0.92)',
              borderColor: 'rgba(227, 223, 213, 1)',
              boxShadow: '0 14px 40px -18px rgba(14, 36, 51, 0.24)',
              ease: 'power2.out',
              scrollTrigger: {
                start: 10,
                end: 150,
                scrub: 0.35,
              },
            },
          );
        });

        mm.add('(max-width: 1023px)', () => {
          gsap.fromTo(
            shell,
            {
              marginTop: 0,
              maxWidth: '100%',
              borderRadius: 0,
              paddingLeft: 20,
              paddingRight: 20,
              height: 70,
              backgroundColor: isHome
                ? 'rgba(14, 36, 51, 0)'
                : 'rgba(247, 246, 242, 0.95)',
              borderColor: isHome
                ? 'rgba(255, 255, 255, 0.14)'
                : 'rgba(227, 223, 213, 1)',
              boxShadow: '0 0 0 0 rgba(14, 36, 51, 0)',
            },
            {
              marginTop: 10,
              maxWidth: '94%',
              borderRadius: 9999,
              paddingLeft: 18,
              paddingRight: 14,
              height: 56,
              backgroundColor: 'rgba(247, 246, 242, 0.95)',
              borderColor: 'rgba(227, 223, 213, 1)',
              boxShadow: '0 12px 30px -18px rgba(14, 36, 51, 0.26)',
              ease: 'power2.out',
              scrollTrigger: {
                start: 10,
                end: 120,
                scrub: 0.35,
              },
            },
          );
        });
      }, shell);
    }

    return () => {
      stState.kill();
      ctx?.revert();
    };
  }, [isHome]);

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

  const handleNavClick = (item: NavItem, event: React.MouseEvent<HTMLAnchorElement>) => {
    if (item.hashTarget && isHome) {
      event.preventDefault();
      scrollTo(item.hashTarget, false);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  return (
    <>
      <header className="no-print pointer-events-none fixed inset-x-0 top-0 z-40 flex justify-center px-0">
        <div
          ref={shellRef}
          className={`pointer-events-auto relative mx-auto flex w-full items-center justify-between gap-4 overflow-hidden border transition-[backdrop-filter] duration-300 ${
            isScrolled ? 'backdrop-blur-md' : isHome ? 'backdrop-blur-0' : 'backdrop-blur-md'
          } ${
            !window.matchMedia('(prefers-reduced-motion: reduce)').matches
              ? ''
              : isScrolled
                ? 'mt-3 h-[60px] max-w-[1120px] rounded-full border-limestone bg-porcelain/95 px-6 shadow-capsule'
                : isHome
                  ? 'h-[82px] max-w-full border-white/15 bg-transparent px-5 lg:px-12'
                  : 'h-[82px] max-w-full border-limestone bg-porcelain/95 px-5 lg:px-12'
          }`}
        >
          {/* Logo Segment */}
          <div
            className={`flex shrink-0 items-center pr-4 lg:border-r lg:pr-7 transition-colors duration-300 ${
              isScrolled
                ? 'border-transparent'
                : inverted
                  ? 'border-white/15'
                  : 'border-limestone'
            }`}
          >
            <Link to="/" aria-label="Aurelia Grand Hotel home" className="shrink-0">
              <BrandLogo inverted={inverted} compact={isScrolled} />
            </Link>
          </div>

          {/* Center Architectural Navigation */}
          <nav aria-label="Primary" className="hidden items-center gap-7 lg:flex">
            {navItems.map((item) => {
              const isHashItem = Boolean(item.hashTarget);
              if (isHashItem) {
                return (
                  <a
                    key={item.to}
                    href={item.to}
                    onClick={(e) => {
                      if (isHome) {
                        e.preventDefault();
                        scrollTo(item.hashTarget ?? '#experiences', false);
                      } else {
                        e.preventDefault();
                        navigate(item.to);
                      }
                    }}
                    className={`group relative py-1 text-[10px] font-medium uppercase tracking-[0.2em] transition-colors duration-300 ${
                      inverted
                        ? 'text-porcelain/85 hover:text-white'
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
                  onClick={(e) => handleNavClick(item, e)}
                  className={({ isActive }) =>
                    `group relative py-1 text-[10px] font-medium uppercase tracking-[0.2em] transition-colors duration-300 ${
                      inverted
                        ? isActive
                          ? 'text-white'
                          : 'text-porcelain/85 hover:text-white'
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
            className={`hidden items-center gap-4 pl-4 lg:flex lg:border-l lg:pl-7 transition-colors duration-300 ${
              isScrolled
                ? 'border-transparent'
                : inverted
                  ? 'border-white/15'
                  : 'border-limestone'
            }`}
          >
            {user ? (
              <div className="flex items-center gap-2.5">
                <Link
                  to={user.role === 'admin' ? '/admin' : '/bookings'}
                  className={`inline-flex items-center gap-1.5 border px-3 py-1.5 text-[11px] font-medium transition-colors duration-300 ${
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
                  <span className="max-w-[110px] truncate">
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
                      ? 'text-porcelain/80 hover:text-white'
                      : 'text-slateink hover:text-ocean'
                  }`}
                >
                  <LogOut className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <Link
                to="/login"
                className={`text-[10px] font-medium uppercase tracking-[0.2em] transition-colors duration-300 ${
                  inverted
                    ? 'text-porcelain/85 hover:text-white'
                    : 'text-slateink hover:text-ocean'
                }`}
              >
                Sign In
              </Link>
            )}

            <MagneticButton strength={0.18}>
              <Link
                to="/rooms"
                className={`inline-flex items-center justify-center px-5 py-2.5 text-[10px] font-medium uppercase tracking-[0.2em] transition-all duration-300 ${
                  isScrolled ? 'rounded-full' : 'rounded-none'
                } ${
                  inverted
                    ? 'border border-porcelain/70 bg-transparent text-porcelain hover:bg-porcelain hover:text-ocean'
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
            className={`inline-flex h-9 w-9 items-center justify-center border transition-colors lg:hidden ${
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
            className={`pointer-events-none absolute inset-x-0 bottom-0 h-[1.5px] origin-left ${
              inverted ? 'bg-porcelain/65' : 'bg-terracotta'
            }`}
            style={{ transform: 'scaleX(0)' }}
          />
        </div>
      </header>

      {/* Mobile Drawer (Framer Motion AnimatePresence) */}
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
                <BrandLogo compact />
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
                      isActive ? 'text-terracotta-text italic' : 'text-ocean hover:text-terracotta-text'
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
                            ? 'text-terracotta-text italic'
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
