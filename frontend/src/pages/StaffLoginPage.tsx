import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type MouseEvent as ReactMouseEvent,
} from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import gsap from 'gsap';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
} from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { useAuth } from '../context/AuthContext';
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion';
import { ApiClientError } from '../lib/api';

interface VisualSlide {
  id: string;
  base: string;
  alt: string;
  label: string;
}

const SLIDES: readonly VisualSlide[] = [
  {
    id: 'salon',
    base: '/images/room-suite-aurelia',
    alt: 'Warmly lit lounge salon at Aurelia Grand Hotel with tailored seating and fresh florals',
    label: 'The Grand Salon',
  },
  {
    id: 'courtyard',
    base: '/images/room-single-courtyard',
    alt: 'Sunlit limestone courtyard opening onto calm interiors at Aurelia Grand Hotel',
    label: 'Courtyard Wing',
  },
  {
    id: 'evening',
    base: '/images/room-deluxe-panoramic',
    alt: 'Evening panoramic suite lounge illuminated by soft warm architectural lighting',
    label: 'Evening Lounge',
  },
] as const;

const SLIDE_DURATION_MS = 7000;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const formContainerVariants = {
  hidden: { opacity: 1 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.055,
      delayChildren: 0.05,
    },
  },
};

const formItemVariants = {
  hidden: { opacity: 0, y: 12 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.42, ease: [0.22, 1, 0.36, 1] as const },
  },
};

export function StaffLoginPage() {
  const { user, loading: authLoading, login, logout } = useAuth();
  const navigate = useNavigate();
  const prefersReduced = usePrefersReducedMotion();

  const [activeSlide, setActiveSlide] = useState(0);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});

  const visualPanelRef = useRef<HTMLElement>(null);
  const zoomLayerRef = useRef<HTMLDivElement>(null);
  const parallaxLayerRef = useRef<HTMLDivElement>(null);
  const quickXRef = useRef<gsap.QuickToFunc | null>(null);
  const quickYRef = useRef<gsap.QuickToFunc | null>(null);

  useEffect(() => {
    document.title = 'Staff Portal | Aurelia Grand Hotel';
  }, []);

  useEffect(() => {
    if (!authLoading && user?.role === 'admin') {
      navigate('/admin', { replace: true });
    }
  }, [authLoading, user, navigate]);

  // Subtle auto-advance carousel
  useEffect(() => {
    if (prefersReduced) return;
    const timer = window.setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % SLIDES.length);
    }, SLIDE_DURATION_MS);
    return () => window.clearInterval(timer);
  }, [prefersReduced]);

  // GSAP cinematic entrance zoom + subtle slow breathing scale on slide changes
  useEffect(() => {
    if (prefersReduced || !zoomLayerRef.current) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        zoomLayerRef.current,
        { scale: 1.07 },
        {
          scale: 1.02,
          duration: 6.5,
          ease: 'power2.out',
          overwrite: 'auto',
        },
      );
    }, visualPanelRef);
    return () => ctx.revert();
  }, [activeSlide, prefersReduced]);

  // Subtle pointer parallax on desktop left visual panel
  useEffect(() => {
    if (prefersReduced || !parallaxLayerRef.current) {
      quickXRef.current = null;
      quickYRef.current = null;
      return;
    }
    const target = parallaxLayerRef.current;
    quickXRef.current = gsap.quickTo(target, 'x', { duration: 0.9, ease: 'power3.out' });
    quickYRef.current = gsap.quickTo(target, 'y', { duration: 0.9, ease: 'power3.out' });
    return () => {
      gsap.killTweensOf(target);
      quickXRef.current = null;
      quickYRef.current = null;
    };
  }, [prefersReduced]);

  const handlePanelMouseMove = (e: ReactMouseEvent<HTMLElement>) => {
    if (prefersReduced || !quickXRef.current || !quickYRef.current) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    quickXRef.current(-nx * 14);
    quickYRef.current(-ny * 10);
  };

  const handlePanelMouseLeave = () => {
    quickXRef.current?.(0);
    quickYRef.current?.(0);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedEmail = email.trim();
    const nextFieldErrors: { email?: string; password?: string } = {};
    if (!trimmedEmail) {
      nextFieldErrors.email = 'Please enter your work email address.';
    } else if (!EMAIL_RE.test(trimmedEmail)) {
      nextFieldErrors.email = 'Please enter a valid email address.';
    }
    if (!password) {
      nextFieldErrors.password = 'Please enter your password.';
    }

    if (nextFieldErrors.email || nextFieldErrors.password) {
      setFieldErrors(nextFieldErrors);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    try {
      const signedInUser = await login({ email: trimmedEmail, password });
      if (signedInUser.role !== 'admin') {
        try {
          await logout();
        } catch {
          // Local session clearing runs inside AuthContext logout finally block.
        }
        setError(
          'Access restricted. This portal is reserved for authorized Aurelia Grand team members.',
        );
        return;
      }
      navigate('/admin', { replace: true });
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : 'Unable to verify staff credentials. Please try again.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const currentSlide = SLIDES[activeSlide] ?? SLIDES[0]!;

  return (
    <div className="grid min-h-[100dvh] w-full grid-cols-1 overflow-x-clip bg-porcelain lg:grid-cols-[55%_45%]">
      {/* Left 55%: Cinematic Full-Height Hospitality Visual */}
      <section
        ref={visualPanelRef}
        aria-label="Aurelia Grand Hotel interiors"
        onMouseMove={handlePanelMouseMove}
        onMouseLeave={handlePanelMouseLeave}
        className="relative h-60 w-full overflow-hidden bg-ocean-deep sm:h-72 lg:sticky lg:top-0 lg:h-[100dvh]"
      >
        <div ref={parallaxLayerRef} className="absolute -inset-4 will-change-transform">
          <div ref={zoomLayerRef} className="relative h-full w-full will-change-transform">
            <AnimatePresence mode="sync" initial={false}>
              <motion.picture
                key={currentSlide.id}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: prefersReduced ? 0 : 0.9, ease: [0.22, 1, 0.36, 1] }}
                className="absolute inset-0 block h-full w-full"
              >
                <source srcSet={`${currentSlide.base}.webp`} type="image/webp" />
                <img
                  src={`${currentSlide.base}.png`}
                  alt={currentSlide.alt}
                  loading="eager"
                  decoding="auto"
                  {...({ fetchpriority: activeSlide === 0 ? 'high' : 'auto' } as Record<string, string>)}
                  className="h-full w-full object-cover object-center"
                />
              </motion.picture>
            </AnimatePresence>
          </div>
        </div>

        {/* Restrained warm-charcoal readability scrims (avoid heavy dark blue cast) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0C141D]/90 via-[#0C141D]/40 to-[#0C141D]/50"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-[#0C141D]/55 to-transparent"
        />

        {/* Overlay content */}
        <div className="relative z-10 flex h-full flex-col justify-between p-6 sm:p-8 lg:p-11 xl:p-14">
          {/* Top bar: original white logo + mobile Back to Hotel link */}
          <div className="flex items-center justify-between gap-4">
            <Link
              to="/"
              aria-label="Return to Aurelia Grand Hotel"
              className="inline-flex shrink-0 items-center focus-visible:outline-champagne"
            >
              <BrandLogo
                tone="white"
                animateEntrance
                sizeClassName="h-[30px] sm:h-[34px] lg:h-[42px]"
              />
            </Link>

            <Link
              to="/"
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-3.5 py-2 text-xs font-semibold text-white backdrop-blur-sm transition-colors hover:bg-white hover:text-ocean focus-visible:outline-champagne lg:hidden"
            >
              <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.8} aria-hidden="true" />
              Back to Hotel
            </Link>
          </div>

          {/* Bottom editorial headline & minimal slide indicators */}
          <div className="flex items-end justify-between gap-6">
            <div className="max-w-xl text-white">
              <div className="hidden items-center gap-3 sm:flex">
                <span aria-hidden="true" className="h-px w-8 bg-champagne" />
                <span className="text-xs font-medium tracking-[0.14em] text-champagne uppercase">
                  {currentSlide.label}
                </span>
              </div>
              <h2 className="mt-2 text-balance font-serif text-[clamp(1.7rem,3.35vw,3.45rem)] font-normal leading-[1.04] tracking-[-0.015em] text-white sm:mt-3.5">
                Behind every <br className="hidden lg:block" />
                exceptional stay.
              </h2>
              <p className="mt-3 hidden max-w-md text-sm leading-relaxed text-white/80 sm:block lg:text-[15px]">
                Coordinate arrivals, suite availability, and daily guest service from one calm,
                focused workspace.
              </p>
            </div>

            {/* Minimal hairline progress indicators */}
            <div
              className="hidden shrink-0 items-center gap-2 pb-1 sm:flex"
              role="tablist"
              aria-label="Gallery slides"
            >
              {SLIDES.map((slide, idx) => {
                const isActive = idx === activeSlide;
                return (
                  <button
                    key={slide.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    aria-label={`Show ${slide.label}`}
                    onClick={() => setActiveSlide(idx)}
                    className="group relative flex h-6 w-9 items-center focus-visible:outline-champagne"
                  >
                    <span className="relative h-[2px] w-full overflow-hidden rounded-full bg-white/30 transition-colors group-hover:bg-white/50">
                      {isActive && (
                        <motion.span
                          key={`${slide.id}-${activeSlide}`}
                          initial={{ scaleX: prefersReduced ? 1 : 0 }}
                          animate={{ scaleX: 1 }}
                          transition={{
                            duration: prefersReduced ? 0 : SLIDE_DURATION_MS / 1000,
                            ease: 'linear',
                          }}
                          className="block h-full w-full origin-left bg-champagne"
                        />
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Right 45%: Clean Porcelain Light Authentication Surface (no surrounding card) */}
      <main className="flex min-h-[calc(100dvh-15rem)] flex-col justify-between bg-porcelain px-6 py-8 sm:min-h-[calc(100dvh-18rem)] sm:px-10 sm:py-10 lg:min-h-[100dvh] lg:px-14 lg:py-10 xl:px-20">
        {/* Top bar (desktop Back to Hotel link at top right) */}
        <div className="hidden items-center justify-end lg:flex">
          <Link
            to="/"
            className="group inline-flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-slateink transition-colors hover:bg-mist hover:text-ocean"
          >
            <ArrowLeft
              className="h-3.5 w-3.5 transition-transform duration-200 group-hover:-translate-x-0.5"
              strokeWidth={1.8}
              aria-hidden="true"
            />
            Back to Hotel
          </Link>
        </div>

        {/* Vertically centered unboxed form */}
        <motion.div
          variants={formContainerVariants}
          initial={prefersReduced ? 'visible' : 'hidden'}
          animate="visible"
          className="mx-auto my-auto w-full max-w-[440px] py-4 sm:py-8"
        >
          <motion.header variants={formItemVariants}>
            <div className="flex items-center gap-2.5">
              <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-champagne" />
              <p className="text-xs font-semibold tracking-[0.1em] text-teal-text uppercase">
                Staff Portal
              </p>
            </div>
            <h1 className="mt-3 font-serif text-[42px] font-medium leading-[1.03] tracking-[-0.015em] text-ocean sm:text-[48px]">
              Welcome back
            </h1>
            <p className="mt-2.5 text-[15px] leading-relaxed text-slateink">
              Sign in to manage your property.
            </p>
          </motion.header>

          <AnimatePresence initial={false}>
            {error && (
              <motion.div
                key="staff-error"
                role="alert"
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.2 }}
                className="mt-6 flex items-start gap-2.5 rounded-[12px] border border-cancelled-ink/20 bg-cancelled-bg px-4 py-3 text-sm leading-snug text-cancelled-ink"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.8} aria-hidden="true" />
                <span>{error}</span>
              </motion.div>
            )}
          </AnimatePresence>

          <motion.form
            variants={formItemVariants}
            onSubmit={(e) => void handleSubmit(e)}
            noValidate
            className="mt-8 space-y-5"
          >
            <div>
              <label
                htmlFor="staff-email"
                className="mb-2 block text-xs font-semibold text-ocean"
              >
                Email address
              </label>
              <div className="group relative">
                <Mail
                  className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slateink/70 transition-colors duration-200 group-focus-within:text-teal"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <input
                  id="staff-email"
                  type="email"
                  autoComplete="username"
                  required
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setError(null);
                    setFieldErrors((prev) => ({ ...prev, email: undefined }));
                  }}
                  aria-invalid={Boolean(fieldErrors.email)}
                  aria-describedby={fieldErrors.email ? 'staff-email-error' : undefined}
                  placeholder="name@aureliagrand.com"
                  className="h-12 w-full rounded-[12px] border border-[#CBD5E1] bg-white pl-11 pr-4 text-sm text-ocean placeholder:text-slateink/55 transition-all duration-200 hover:border-ocean/40 focus:border-teal focus:outline-none focus:ring-2 focus:ring-teal/15"
                />
              </div>
              {fieldErrors.email && (
                <p id="staff-email-error" className="mt-1.5 text-xs text-cancelled-ink">
                  {fieldErrors.email}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="staff-password"
                className="mb-2 block text-xs font-semibold text-ocean"
              >
                Password
              </label>
              <div className="group relative">
                <Lock
                  className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slateink/70 transition-colors duration-200 group-focus-within:text-teal"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <input
                  id="staff-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  maxLength={128}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setError(null);
                    setFieldErrors((prev) => ({ ...prev, password: undefined }));
                  }}
                  aria-invalid={Boolean(fieldErrors.password)}
                  aria-describedby={fieldErrors.password ? 'staff-password-error' : undefined}
                  placeholder="Enter your password"
                  className="h-12 w-full rounded-[12px] border border-[#CBD5E1] bg-white pl-11 pr-12 text-sm text-ocean placeholder:text-slateink/55 transition-all duration-200 hover:border-ocean/40 focus:border-teal focus:outline-none focus:ring-2 focus:ring-teal/15"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slateink/70 transition-colors hover:bg-mist hover:text-ocean"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  )}
                </button>
              </div>
              {fieldErrors.password && (
                <p id="staff-password-error" className="mt-1.5 text-xs text-cancelled-ink">
                  {fieldErrors.password}
                </p>
              )}
            </div>

            <motion.button
              type="submit"
              disabled={submitting}
              whileTap={prefersReduced || submitting ? undefined : { scale: 0.99 }}
              className="group mt-2 inline-flex h-12 w-full items-center justify-center gap-2 rounded-[12px] bg-ocean px-6 text-sm font-semibold text-white transition-colors duration-200 hover:bg-teal disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Signing in...
                </>
              ) : (
                <>
                  Sign In
                  <ArrowRight
                    className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1"
                    strokeWidth={1.8}
                    aria-hidden="true"
                  />
                </>
              )}
            </motion.button>
          </motion.form>

          <motion.div
            variants={formItemVariants}
            className="mt-8 flex flex-col gap-3 border-t border-limestone pt-6 sm:flex-row sm:items-center sm:justify-between"
          >
            <p className="inline-flex items-center gap-2 text-xs text-slateink">
              <ShieldCheck className="h-4 w-4 shrink-0 text-teal" strokeWidth={1.75} aria-hidden="true" />
              Authorized hotel staff only.
            </p>
            <Link
              to="/login"
              className="text-xs font-semibold text-teal-text underline decoration-teal/40 underline-offset-4 transition-colors hover:text-ocean hover:decoration-ocean"
            >
              Guest Sign In
            </Link>
          </motion.div>
        </motion.div>

        {/* Quiet bottom line */}
        <footer className="flex items-center justify-between text-xs text-slateink/75">
          <span>Aurelia Grand Hotel</span>
          <span>Management Portal</span>
        </footer>
      </main>
    </div>
  );
}
