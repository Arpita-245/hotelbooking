import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, ShieldCheck } from 'lucide-react';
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
    !raw.toLowerCase().startsWith('/login')
  ) {
    return raw;
  }
  return null;
}

export function LoginPage() {
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const nextPath = safeNextPath(searchParams.get('next'));

  const [mode, setMode] = useState<AuthMode>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setError(null);
    setFieldErrors({});
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setFieldErrors({});

    if (mode === 'register' && fullName.trim().length < 2) {
      setFieldErrors({ fullName: ['Please enter your full name.'] });
      return;
    }
    if (!email.trim()) {
      setFieldErrors({ email: ['Please enter your email address.'] });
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
        setError('Unable to complete authentication. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="subpage-shell editorial-container">
      <div className="mx-auto grid max-w-6xl grid-cols-1 overflow-hidden border border-limestone bg-chalk shadow-editorial lg:grid-cols-12">
        {/* Left Full-Height Architectural Photography */}
        <div className="relative hidden overflow-hidden bg-ocean lg:col-span-5 lg:flex lg:min-h-[500px] lg:flex-col lg:justify-end">
          <div className="absolute inset-0">
            <RoomImage
              src="/images/hero-lobby.png"
              alt="Aurelia Grand architectural limestone lobby"
              aspectClassName="h-full w-full"
            />
          </div>
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-ocean-deep/90 via-ocean/35 to-ocean-deep/35"
          />
          <div className="relative z-10 mb-auto p-9">
            <BrandLogo variant="monogram" tone="white" sizeClassName="h-[44px]" />
          </div>
          <div className="relative z-10 p-9 text-porcelain">
            <p className="text-[11px] font-medium uppercase tracking-[0.22em] text-sand">
              Aurelia Grand Ledger
            </p>
            <p className="mt-2 font-serif text-3xl leading-[1.1]">
              Every stay, folio, and arrival detail in one calm ledger.
            </p>
            <p className="mt-3 text-xs leading-relaxed text-porcelain/80">
              Sign in as a guest to manage reservations, or use authorized staff
              credentials for the operations console.
            </p>
          </div>
        </div>

        {/* Right Porcelain Auth Ledger */}
        <div className="p-6 sm:p-8 lg:col-span-7 lg:p-10">
          <div
            className="inline-flex gap-7 border-b border-limestone"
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
                  onClick={() => switchMode(item)}
                  onKeyDown={(e) => {
                    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
                      e.preventDefault();
                      const next = idx === 0 ? 'register' : 'login';
                      switchMode(next);
                      document.getElementById(`auth-tab-${next}`)?.focus();
                    } else if (e.key === 'Home') {
                      e.preventDefault();
                      switchMode('login');
                      document.getElementById('auth-tab-login')?.focus();
                    } else if (e.key === 'End') {
                      e.preventDefault();
                      switchMode('register');
                      document.getElementById('auth-tab-register')?.focus();
                    }
                  }}
                  className={`relative pb-3 text-[11px] font-medium uppercase tracking-[0.18em] transition-colors ${
                    active ? 'text-ocean' : 'text-slateink hover:text-ocean'
                  }`}
                >
                  {item === 'login' ? 'Sign In' : 'Create Account'}
                  {active && (
                    <motion.span
                      layoutId="auth-mode"
                      transition={{ type: 'spring', stiffness: 420, damping: 36 }}
                      className="absolute inset-x-0 -bottom-px h-[2px] bg-terracotta"
                    />
                  )}
                </button>
              );
            })}
          </div>

          <header className="mt-8">
            <p className="editorial-eyebrow">
              {mode === 'login' ? 'Welcome Back' : 'Guest Registration'}
            </p>
            <h1 className="mt-2 font-serif text-4xl leading-tight text-ocean sm:text-5xl">
              {mode === 'login' ? 'Sign in to Aurelia Grand' : 'Create your guest account'}
            </h1>
            <p className="mt-2.5 text-sm text-slateink">
              {mode === 'login'
                ? 'Access personal stay records or authorized staff operations.'
                : 'Create an account so reservations booked while signed in appear in My Stays.'}
            </p>
          </header>

          {error && (
            <ErrorBanner
              className="mt-6"
              title={mode === 'login' ? 'Sign in unsuccessful' : 'Registration unsuccessful'}
              message={error}
            />
          )}

          <form onSubmit={(e) => void handleSubmit(e)} noValidate className="mt-8 space-y-6">
            {mode === 'register' && (
              <div>
                <label htmlFor="auth-name" className="editorial-label">
                  Full Name
                </label>
                <input
                  id="auth-name"
                  type="text"
                  autoComplete="name"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Elena Vance"
                  aria-invalid={Boolean(fieldErrors.fullName)}
                  aria-describedby={fieldErrors.fullName?.[0] ? 'auth-name-error' : undefined}
                  className="editorial-input-underline"
                />
                {fieldErrors.fullName?.[0] && (
                  <p id="auth-name-error" className="mt-1.5 text-xs text-cancelled-ink">
                    {fieldErrors.fullName[0]}
                  </p>
                )}
              </div>
            )}

            <div>
              <label htmlFor="auth-email" className="editorial-label">
                Email Address
              </label>
              <input
                id="auth-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                aria-invalid={Boolean(fieldErrors.email)}
                aria-describedby={fieldErrors.email?.[0] ? 'auth-email-error' : undefined}
                className="editorial-input-underline"
              />
              {fieldErrors.email?.[0] && (
                <p id="auth-email-error" className="mt-1.5 text-xs text-cancelled-ink">
                  {fieldErrors.email[0]}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="auth-password" className="editorial-label">
                Password
              </label>
              <input
                id="auth-password"
                type="password"
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === 'login' ? 'Enter your password' : 'Minimum 8 characters'}
                aria-invalid={Boolean(fieldErrors.password)}
                aria-describedby={fieldErrors.password?.[0] ? 'auth-password-error' : undefined}
                className="editorial-input-underline"
              />
              {fieldErrors.password?.[0] && (
                <p id="auth-password-error" className="mt-1.5 text-xs text-cancelled-ink">
                  {fieldErrors.password[0]}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="btn-primary w-full py-4"
            >
              {submitting
                ? 'Please wait...'
                : mode === 'login'
                  ? 'Sign In'
                  : 'Create Guest Account'}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <div className="mt-8 flex items-start gap-2.5 border-t border-limestone pt-6 text-xs text-slateink">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-ocean" strokeWidth={1.6} />
            <p>
              Sessions use HTTP-only cookies. No account is needed to reserve a residence or
              open a folio using your{' '}
              <Link
                to="/bookings"
                className="font-medium text-terracotta-text underline underline-offset-4 hover:text-ocean"
              >
                reference code
              </Link>
              .
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
