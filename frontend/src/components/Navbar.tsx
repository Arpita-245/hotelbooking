import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { LogOut, Menu, ShieldCheck, User, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { BrandLogo } from './BrandLogo';

interface NavItem {
  label: string;
  to: string;
  end?: boolean;
}

export function Navbar() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const drawerRef = useRef<HTMLElement>(null);
  const drawerCloseBtnRef = useRef<HTMLButtonElement>(null);

  const isHome = location.pathname === '/';
  const transparent = isHome && !scrolled && !drawerOpen;

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 48);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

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
    { label: 'Home', to: '/', end: true },
    { label: 'Rooms & Suites', to: '/rooms' },
    { label: 'My Stays', to: '/bookings' },
    { label: user?.role === 'admin' ? 'Management' : 'Staff Console', to: '/admin' },
  ];

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  return (
    <>
      <header
        className={`no-print fixed inset-x-0 top-0 z-40 transition-all duration-300 ${
          transparent
            ? 'bg-gradient-to-b from-espresso/65 via-espresso/30 to-transparent text-alabaster'
            : 'border-b border-stoneborder bg-alabaster/95 text-espresso backdrop-blur-md'
        }`}
      >
        <div className="editorial-container flex h-20 items-center justify-between gap-4">
          <Link
            to="/"
            aria-label="Aurelia Grand Hotel home"
            className="shrink-0 focus-visible:outline-brass"
          >
            <BrandLogo inverted={transparent} />
          </Link>

          {/* Desktop Navigation */}
          <nav aria-label="Primary" className="hidden items-center gap-8 lg:flex">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `relative py-1 text-[11px] font-medium uppercase tracking-[0.18em] transition-colors ${
                    transparent
                      ? isActive
                        ? 'text-white'
                        : 'text-alabaster/80 hover:text-white'
                      : isActive
                        ? 'text-espresso'
                        : 'text-mutedstone hover:text-espresso'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    {item.label}
                    <span
                      aria-hidden="true"
                      className={`absolute inset-x-0 -bottom-1 h-px transition-transform duration-300 ${
                        transparent ? 'bg-alabaster' : 'bg-brass'
                      } ${isActive ? 'scale-x-100' : 'scale-x-0'}`}
                    />
                  </>
                )}
              </NavLink>
            ))}
          </nav>

          {/* Desktop Right Controls */}
          <div className="hidden items-center gap-4 lg:flex">
            {user ? (
              <div className="flex items-center gap-3">
                <Link
                  to={user.role === 'admin' ? '/admin' : '/bookings'}
                  className={`inline-flex items-center gap-2 rounded-sm border px-3 py-1.5 text-xs transition-colors ${
                    transparent
                      ? 'border-alabaster/30 bg-white/10 text-alabaster hover:bg-white/20'
                      : 'border-stoneborder bg-white text-espresso hover:border-brass'
                  }`}
                >
                  {user.role === 'admin' ? (
                    <ShieldCheck className="h-3.5 w-3.5 text-brass" />
                  ) : (
                    <User className="h-3.5 w-3.5" />
                  )}
                  <span className="max-w-[140px] truncate font-medium">
                    {user.fullName.split(' ')[0]}
                  </span>
                </Link>
                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  aria-label="Sign out"
                  title="Sign out"
                  className={`inline-flex items-center gap-1.5 rounded-sm px-2.5 py-2 text-[11px] font-medium uppercase tracking-[0.14em] transition-colors ${
                    transparent
                      ? 'text-alabaster/80 hover:text-white'
                      : 'text-mutedstone hover:text-espresso'
                  }`}
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span className="sr-only xl:not-sr-only">Sign Out</span>
                </button>
              </div>
            ) : (
              <Link
                to="/login"
                className={`text-[11px] font-medium uppercase tracking-[0.18em] transition-colors ${
                  transparent
                    ? 'text-alabaster/85 hover:text-white'
                    : 'text-mutedstone hover:text-espresso'
                }`}
              >
                Sign In
              </Link>
            )}

            <Link
              to="/rooms"
              className={`rounded-sm px-5 py-2.5 text-[11px] font-medium uppercase tracking-[0.18em] transition-all duration-200 ${
                transparent
                  ? 'border border-alabaster/70 bg-alabaster/15 text-white backdrop-blur-sm hover:bg-alabaster hover:text-espresso'
                  : 'bg-espresso text-alabaster hover:bg-stone-800'
              }`}
            >
              Reserve
            </Link>
          </div>

          {/* Mobile Menu Trigger */}
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Open navigation menu"
            aria-expanded={drawerOpen}
            className={`inline-flex h-10 w-10 items-center justify-center rounded-sm border transition-colors lg:hidden ${
              transparent
                ? 'border-alabaster/40 text-alabaster hover:bg-white/15'
                : 'border-stoneborder text-espresso hover:bg-stone-100'
            }`}
          >
            <Menu className="h-5 w-5" />
          </button>
        </div>
      </header>

      {/* Mobile Drawer */}
      {drawerOpen && (
        <div
          className="no-print fixed inset-0 z-50 lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <div
            className="absolute inset-0 bg-espresso/50 backdrop-blur-[2px] animate-fade-only"
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
          />
          <aside
            ref={drawerRef}
            className="absolute inset-y-0 right-0 flex w-full max-w-xs flex-col border-l border-stoneborder bg-alabaster p-6 shadow-floating animate-slide-in-right"
          >
            <div className="flex items-center justify-between border-b border-stoneborder pb-5">
              <BrandLogo compact />
              <button
                ref={drawerCloseBtnRef}
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close navigation menu"
                className="rounded-sm p-2 text-mutedstone hover:bg-stone-200/70 hover:text-espresso"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <nav aria-label="Mobile" className="mt-8 flex flex-col gap-1">
              {navItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `rounded-sm px-3 py-3 text-xs font-medium uppercase tracking-[0.2em] transition-colors ${
                      isActive
                        ? 'bg-brass-soft/80 text-brass-text'
                        : 'text-espresso hover:bg-stone-200/50'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}
            </nav>

            <div className="mt-auto space-y-3 border-t border-stoneborder pt-6">
              {user ? (
                <>
                  <div className="px-3 pb-1">
                    <p className="text-xs font-medium text-espresso">{user.fullName}</p>
                    <p className="truncate text-xs text-mutedstone">{user.email}</p>
                    <p className="mt-1 text-[10px] uppercase tracking-[0.16em] text-brass-text">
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
                Reserve a Suite
              </Link>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
