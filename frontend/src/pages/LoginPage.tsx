import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, ShieldCheck } from 'lucide-react';
import { ErrorBanner } from '../components/ErrorBanner';
import { RoomImage } from '../components/RoomImage';
import { useAuth } from '../context/AuthContext';
import { ApiClientError } from '../lib/api';

type AuthMode = 'login' | 'register';

function safeNextPath(raw: string | null): string | null {
  if (!raw) return null;
  // Prevent open-redirect: allow only relative single-slash paths without backslashes
  if (raw.startsWith('/') && !raw.startsWith('//') && !raw.includes('\\')) return raw;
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
        navigate(nextPath && !nextPath.startsWith('/admin') ? nextPath : '/bookings', {
          replace: true,
        });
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
    <div className="editorial-container py-12 lg:py-20">
      <div className="mx-auto grid max-w-5xl grid-cols-1 overflow-hidden rounded-sm border border-stoneborder bg-white shadow-editorial lg:grid-cols-12">
        {/* Left Editorial Imagery */}
        <div className="relative hidden overflow-hidden bg-espresso lg:col-span-5 lg:flex lg:min-h-[560px] lg:flex-col lg:justify-end">
          <div className="absolute inset-0">
            <RoomImage
              src="/images/room-suite-aurelia.png"
              alt="The Aurelia Signature Suite"
              aspectClassName="h-full w-full"
              eager
            />
          </div>
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-espresso/90 via-espresso/35 to-espresso/15"
          />
          <div className="relative z-10 p-8 text-alabaster">
            <p className="text-[11px] font-medium uppercase tracking-[0.22em] text-[#E6CFA6]">
              Aurelia Grand Membership
            </p>
            <h2 className="mt-2 font-serif text-2xl leading-snug">
              Every stay, receipt, and preference in one serene place.
            </h2>
            <p className="mt-2.5 text-xs leading-relaxed text-alabaster/80">
              Sign in as a guest to manage your reservations, or use authorized staff
              credentials to access the management console.
            </p>
          </div>
        </div>

        {/* Right Form Panel */}
        <div className="p-7 sm:p-10 lg:col-span-7 lg:p-12">
          <div className="inline-flex rounded-sm border border-stoneborder bg-alabaster p-1" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              onClick={() => switchMode('login')}
              className={`rounded-sm px-5 py-2 text-[11px] font-medium uppercase tracking-[0.16em] transition-colors ${
                mode === 'login'
                  ? 'bg-espresso text-alabaster'
                  : 'text-mutedstone hover:text-espresso'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'register'}
              onClick={() => switchMode('register')}
              className={`rounded-sm px-5 py-2 text-[11px] font-medium uppercase tracking-[0.16em] transition-colors ${
                mode === 'register'
                  ? 'bg-espresso text-alabaster'
                  : 'text-mutedstone hover:text-espresso'
              }`}
            >
              Create Account
            </button>
          </div>

          <header className="mt-7">
            <p className="editorial-eyebrow">
              {mode === 'login' ? 'Welcome Back' : 'Guest Registration'}
            </p>
            <h1 className="mt-2 font-serif text-3xl text-espresso sm:text-4xl">
              {mode === 'login' ? 'Sign in to Aurelia Grand' : 'Create your guest account'}
            </h1>
            <p className="mt-2 text-sm text-mutedstone">
              {mode === 'login'
                ? 'Access your personal stay history or authorized staff management tools.'
                : 'Register with your email to link upcoming and past reservations automatically.'}
            </p>
          </header>

          {error && (
            <ErrorBanner
              className="mt-6"
              title={mode === 'login' ? 'Sign in unsuccessful' : 'Registration unsuccessful'}
              message={error}
            />
          )}

          <form onSubmit={(e) => void handleSubmit(e)} noValidate className="mt-7 space-y-5">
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
                  className="editorial-input"
                />
                {fieldErrors.fullName?.[0] && (
                  <p className="mt-1.5 text-xs text-cancelled-ink">{fieldErrors.fullName[0]}</p>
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
                className="editorial-input"
              />
              {fieldErrors.email?.[0] && (
                <p className="mt-1.5 text-xs text-cancelled-ink">{fieldErrors.email[0]}</p>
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
                placeholder={
                  mode === 'login' ? 'Enter your password' : 'Minimum 8 characters'
                }
                aria-invalid={Boolean(fieldErrors.password)}
                className="editorial-input"
              />
              {fieldErrors.password?.[0] && (
                <p className="mt-1.5 text-xs text-cancelled-ink">{fieldErrors.password[0]}</p>
              )}
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="btn-primary w-full py-3.5"
            >
              {submitting
                ? 'Please wait…'
                : mode === 'login'
                  ? 'Sign In'
                  : 'Create Guest Account'}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <div className="mt-7 flex items-start gap-2.5 border-t border-stoneborder pt-6 text-xs text-mutedstone">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brass" />
            <p>
              Sessions are secured with HTTP-only cookies. No account is required to book a
              room or retrieve a receipt using your{' '}
              <Link to="/bookings" className="font-medium text-brass-text underline underline-offset-4 hover:text-espresso">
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
