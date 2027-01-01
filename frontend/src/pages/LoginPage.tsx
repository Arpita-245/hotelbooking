import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  User,
} from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { ErrorBanner } from '../components/ErrorBanner';
import { RoomImage } from '../components/RoomImage';
import { useAuth } from '../context/AuthContext';
import { ApiClientError } from '../lib/api';

type AuthMode = 'login' | 'register';

function safeNextPath(raw: string | null): string | null {
  if (!raw) return null;
  if (
    raw.startsWith('/') &&
    !raw.startsWith('//') &&
    !raw.includes('\\') &&
    !/[\u0000-\u001F\u007F]/.test(raw) &&
    !raw.toLowerCase().startsWith('/login') &&
    !raw.toLowerCase().startsWith('/staff')
  ) {
    return raw;
  }
  return null;
}

export function LoginPage() {
  const { user, loading: authLoading, login, register } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const nextPath = safeNextPath(searchParams.get('next'));
  const requestedMode = searchParams.get('mode') === 'register' ? 'register' : 'login';

  const [mode, setMode] = useState<AuthMode>(requestedMode);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  useEffect(() => {
    setMode(requestedMode);
  }, [requestedMode]);

  useEffect(() => {
    if (authLoading || !user) return;
    if (user.role === 'admin') {
      navigate(nextPath ?? '/admin', { replace: true });
    } else {
      navigate(
        nextPath && !nextPath.toLowerCase().startsWith('/admin') ? nextPath : '/bookings',
        { replace: true },
      );
    }
  }, [authLoading, user, nextPath, navigate]);

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setError(null);
    setFieldErrors({});
    const nextParams = new URLSearchParams(searchParams);
    if (nextMode === 'register') {
      nextParams.set('mode', 'register');
    } else {
      nextParams.delete('mode');
    }
    setSearchParams(nextParams, { replace: true });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setFieldErrors({});

    if (mode === 'register' && fullName.trim().length < 2) {
      setFieldErrors({ fullName: ['Please enter your full name.'] });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setFieldErrors({ email: ['Please enter a valid email address.'] });
      return;
    }
    if (password.length < (mode === 'register' ? 8 : 1)) {
      setFieldErrors({
        password: [
          mode === 'register'
            ? 'Password must be at least 8 characters.'
            : 'Please enter your password.',
        ],
      });
      return;
    }
    if (new TextEncoder().encode(password).length > 72) {
      setFieldErrors({ password: ['Password must be 72 UTF-8 bytes or fewer.'] });
      return;
    }

    setSubmitting(true);
    try {
      const signedInUser =
        mode === 'login'
          ? await login({ email: email.trim(), password })
          : await register({
              fullName: fullName.trim(),
              email: email.trim(),
              password,
            });

      if (signedInUser.role === 'admin') {
        navigate(nextPath ?? '/admin', { replace: true });
      } else {
        navigate(
          nextPath && !nextPath.toLowerCase().startsWith('/admin') ? nextPath : '/bookings',
          { replace: true },
        );
      }
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
        if (err.details) setFieldErrors(err.details);
      } else {
        setError('Unable to sign you in right now. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid min-h-screen grid-cols-1 bg-white lg:grid-cols-2">
      {/* Left 50% Immersive Coastal Photography (compact header on mobile) */}
      <div className="relative h-52 overflow-hidden bg-ocean sm:h-64 lg:sticky lg:top-0 lg:h-screen">
        <RoomImage
          src="/images/hero-pool.png"
          alt="Aurelia Grand coastal infinity pool overlooking calm horizon waters"
          aspectClassName="h-full w-full"
          eager
          highPriority
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-ocean-deep/90 via-ocean/40 to-ocean-deep/45"
        />

        <div className="absolute inset-0 flex flex-col justify-between p-6 sm:p-8 lg:p-12">
          <div className="flex items-center justify-between gap-4">
            <Link to="/" aria-label="Aurelia Grand Hotel home">
              <BrandLogo tone="white" sizeClassName="h-[32px] lg:h-[42px]" />
            </Link>
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/30 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white backdrop-blur-sm transition-colors hover:bg-white hover:text-ocean lg:hidden"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Home
            </Link>
          </div>

          <div className="hidden max-w-md space-y-5 text-white lg:block">
            <p className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-3.5 py-1.5 text-xs font-medium text-champagne backdrop-blur-sm">
              Guest Experience
            </p>
            <h2 className="font-serif text-5xl font-light leading-[1.05]">
              Your coastal stays, effortlessly organized.
            </h2>
            <p className="text-sm leading-relaxed text-white/80">
              View upcoming reservations, download receipts, adjust stay dates, and keep your
              guest details ready for every arrival.
            </p>
            <ul className="space-y-2.5 pt-2 text-sm text-white/90">
              {[
                'Instant access to every reservation made with your account',
                'Modify dates, guest count, or cancel directly online',
                'Print-ready stay receipts anytime',
              ].map((benefit) => (
                <li key={benefit} className="flex items-center gap-2.5">
                  <CheckCircle2
                    className="h-4 w-4 shrink-0 text-champagne"
                    strokeWidth={1.8}
                    aria-hidden="true"
                  />
                  {benefit}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* Right 50% Clean White Authentication Surface */}
      <main className="flex flex-col justify-between bg-porcelain px-6 py-8 sm:px-10 lg:bg-white lg:px-14 lg:py-10 xl:px-20">
        <div className="hidden items-center justify-between lg:flex">
          <Link
            to="/"
            className="inline-flex items-center gap-2 rounded-xl border border-limestone bg-porcelain px-4 py-2 text-xs font-semibold text-ocean transition-colors hover:border-teal hover:bg-teal-soft"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to Home
          </Link>
          <span className="text-xs font-medium text-slateink">Direct Guest Portal</span>
        </div>

        <div className="mx-auto w-full max-w-md py-6 lg:py-10">
          {/* Segmented Mode Switch */}
          <div
            className="grid grid-cols-2 rounded-2xl border border-limestone bg-mist/70 p-1.5"
            role="tablist"
            aria-label="Authentication mode"
          >
            {(['login', 'register'] as const).map((item, idx) => {
              const active = mode === item;
              return (
                <button
                  key={item}
                  id={`auth-tab-${item}`}
                  type="button"
                  role="tab"
                  tabIndex={active ? 0 : -1}
                  aria-selected={active}
                  aria-controls={`auth-panel-${item}`}
                  onClick={() => switchMode(item)}
                  onKeyDown={(e) => {
                    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
                      e.preventDefault();
                      const next = idx === 0 ? 'register' : 'login';
                      switchMode(next);
                      document.getElementById(`auth-tab-${next}`)?.focus();
                    }
                  }}
                  className={`relative rounded-xl py-2.5 text-sm font-semibold transition-colors ${
                    active ? 'text-ocean' : 'text-slateink hover:text-ocean'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="guest-auth-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                      className="absolute inset-0 rounded-xl bg-white shadow-sm"
                    />
                  )}
                  <span className="relative z-10">
                    {item === 'login' ? 'Sign In' : 'Create Account'}
                  </span>
                </button>
              );
            })}
          </div>

          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={mode}
              id={`auth-panel-${mode}`}
              role="tabpanel"
              aria-labelledby={`auth-tab-${mode}`}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="mt-8"
            >
              <header>
                <h1 className="font-serif text-4xl leading-tight text-ocean sm:text-[42px]">
                  {mode === 'login' ? 'Welcome back' : 'Create your account'}
                </h1>
                <p className="mt-2 text-sm text-slateink">
                  {mode === 'login'
                    ? 'Sign in to view and manage your upcoming stays.'
                    : 'Join to keep all your reservations and receipts in one place.'}
                </p>
              </header>

              {error && (
                <ErrorBanner
                  className="mt-5"
                  title={mode === 'login' ? 'Sign in unsuccessful' : 'Could not create account'}
                  message={error}
                />
              )}

              <form onSubmit={(e) => void handleSubmit(e)} noValidate className="mt-7 space-y-5">
                {mode === 'register' && (
                  <div>
                    <label htmlFor="auth-name" className="editorial-label">
                      Full name
                    </label>
                    <div className="relative">
                      <User
                        className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slateink"
                        strokeWidth={1.7}
                        aria-hidden="true"
                      />
                      <input
                        id="auth-name"
                        type="text"
                        autoComplete="name"
                        required
                        value={fullName}
                        onChange={(e) => {
                          setFullName(e.target.value);
                          setError(null);
                          setFieldErrors((prev) => ({ ...prev, fullName: [] }));
                        }}
                        placeholder="Elena Vance"
                        aria-invalid={Boolean(fieldErrors.fullName?.[0])}
                        className="editorial-input pl-10"
                      />
                    </div>
                    {fieldErrors.fullName?.[0] && (
                      <p className="mt-1.5 text-xs text-cancelled-ink">{fieldErrors.fullName[0]}</p>
                    )}
                  </div>
                )}

                <div>
                  <label htmlFor="auth-email" className="editorial-label">
                    Email address
                  </label>
                  <div className="relative">
                    <Mail
                      className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slateink"
                      strokeWidth={1.7}
                      aria-hidden="true"
                    />
                    <input
                      id="auth-email"
                      type="email"
                      autoComplete="email"
                      required
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        setError(null);
                        setFieldErrors((prev) => ({ ...prev, email: [] }));
                      }}
                      placeholder="you@example.com"
                      aria-invalid={Boolean(fieldErrors.email?.[0])}
                      className="editorial-input pl-10"
                    />
                  </div>
                  {fieldErrors.email?.[0] && (
                    <p className="mt-1.5 text-xs text-cancelled-ink">{fieldErrors.email[0]}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="auth-password" className="editorial-label">
                    Password
                  </label>
                  <div className="relative">
                    <Lock
                      className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slateink"
                      strokeWidth={1.7}
                      aria-hidden="true"
                    />
                    <input
                      id="auth-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                      required
                      maxLength={128}
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        setError(null);
                        setFieldErrors((prev) => ({ ...prev, password: [] }));
                      }}
                      placeholder={
                        mode === 'login' ? 'Enter your password' : 'At least 8 characters'
                      }
                      aria-invalid={Boolean(fieldErrors.password?.[0])}
                      className="editorial-input pl-10 pr-11"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slateink transition-colors hover:text-ocean"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Eye className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                  {fieldErrors.password?.[0] && (
                    <p className="mt-1.5 text-xs text-cancelled-ink">{fieldErrors.password[0]}</p>
                  )}
                </div>

                <button type="submit" disabled={submitting} className="btn-primary w-full py-3.5">
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      Please wait...
                    </>
                  ) : (
                    <>
                      {mode === 'login' ? 'Sign In' : 'Create Account'}
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </>
                  )}
                </button>
              </form>
            </motion.div>
          </AnimatePresence>

          <div className="mt-7 flex items-start gap-2.5 rounded-2xl border border-limestone bg-mist/60 p-4 text-xs leading-relaxed text-slateink">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-teal" strokeWidth={1.8} aria-hidden="true" />
            <p>
              Sessions stay securely signed in with HTTP-only cookies. No account is required to
              find a stay using your{' '}
              <Link
                to="/bookings"
                className="font-semibold text-teal-text underline underline-offset-4 hover:text-ocean"
              >
                reference code
              </Link>
              .
            </p>
          </div>
        </div>

        <p className="text-center text-xs text-slateink lg:text-left">
          Hotel team member?{' '}
          <Link
            to="/staff/login"
            className="font-semibold text-ocean underline underline-offset-4 hover:text-teal"
          >
            Open Staff Login
          </Link>
        </p>
      </main>
    </div>
  );
}
