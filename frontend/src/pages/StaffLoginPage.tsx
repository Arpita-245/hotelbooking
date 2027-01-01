import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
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
import { ApiClientError } from '../lib/api';

export function StaffLoginPage() {
  const { user, loading: authLoading, login, logout } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && user?.role === 'admin') {
      navigate('/admin', { replace: true });
    }
  }, [authLoading, user, navigate]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError('Enter both your staff email address and password.');
      return;
    }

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
          'Access restricted. This portal is reserved for authorized Aurelia Grand administrators.',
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

  return (
    <div className="relative flex min-h-screen flex-col justify-between overflow-hidden bg-ocean-deep text-white">
      {/* Subtle architectural grid lines */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(18,106,112,0.28),transparent_48%),radial-gradient(circle_at_85%_80%,rgba(198,168,117,0.14),transparent_42%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 grid grid-cols-4 opacity-20"
      >
        <div className="border-r border-white/10" />
        <div className="border-r border-white/10" />
        <div className="border-r border-white/10" />
        <div />
      </div>

      {/* Minimal Top Bar */}
      <header className="relative z-10 mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-6">
        <Link to="/" aria-label="Return to Aurelia Grand Hotel">
          <BrandLogo tone="white" sizeClassName="h-[34px] sm:h-[40px]" />
        </Link>
        <Link
          to="/"
          className="inline-flex items-center gap-2 rounded-xl border border-white/20 px-4 py-2 text-xs font-semibold text-white/85 transition-colors hover:border-champagne/60 hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to Hotel
        </Link>
      </header>

      {/* Centered Staff Auth Card */}
      <main className="relative z-10 flex flex-1 items-center justify-center px-6 py-10">
        <motion.div
          initial={{ opacity: 1, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
          className="w-full max-w-md rounded-[22px] border border-white/20 border-t-2 border-t-champagne bg-ocean-surface p-7 shadow-floating sm:p-9"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-champagne/40 bg-champagne/10 text-champagne">
              <ShieldCheck className="h-6 w-6" strokeWidth={1.7} aria-hidden="true" />
            </div>
            <div>
              <p className="text-xs font-semibold tracking-[0.06em] text-champagne">
                Restricted Access
              </p>
              <h1 className="font-serif text-3xl text-white">Staff Portal</h1>
            </div>
          </div>

          <p className="mt-4 text-sm leading-relaxed text-white/75">
            Sign in with authorized administrator credentials to manage reservations, room
            inventory, pricing, and audit records.
          </p>

          {error && (
            <div
              role="alert"
              className="mt-5 rounded-xl border border-rose-400/35 bg-rose-500/15 px-4 py-3 text-xs font-medium leading-relaxed text-rose-100"
            >
              {error}
            </div>
          )}

          <form onSubmit={(e) => void handleSubmit(e)} noValidate className="mt-6 space-y-5">
            <div>
              <label htmlFor="staff-email" className="mb-1.5 block text-xs font-medium text-white/85">
                Administrator Email
              </label>
              <div className="relative">
                <Mail
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/45"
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
                  }}
                  placeholder="admin@aureliagrand.com"
                  className="w-full rounded-xl border border-white/20 bg-ocean-deep/70 py-3 pl-10 pr-4 text-sm text-white placeholder:text-white/55 transition-all focus:border-champagne focus:outline-none focus:ring-2 focus:ring-champagne/25"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="staff-password"
                className="mb-1.5 block text-xs font-medium text-white/85"
              >
                Password
              </label>
              <div className="relative">
                <Lock
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/45"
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
                  }}
                  placeholder="Enter your password"
                  className="w-full rounded-xl border border-white/20 bg-ocean-deep/70 py-3 pl-10 pr-11 text-sm text-white placeholder:text-white/55 transition-all focus:border-champagne focus:outline-none focus:ring-2 focus:ring-champagne/25"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-white/55 transition-colors hover:text-white"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-champagne px-6 py-3.5 text-sm font-semibold text-ocean transition-all duration-200 hover:bg-[#d6bb8d] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Verifying access...
                </>
              ) : (
                <>
                  Sign In to Staff Portal
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </>
              )}
            </button>
          </form>

          <div className="mt-6 flex items-start gap-2.5 border-t border-white/10 pt-5 text-xs text-white/75">
            <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-champagne" aria-hidden="true" />
            <p>
              All staff sessions are protected with role verification, revocable refresh tokens,
              and audit logging. Looking for a guest stay?{' '}
              <Link to="/login" className="text-champagne underline underline-offset-4 hover:text-white">
                Guest Sign In
              </Link>
              .
            </p>
          </div>
        </motion.div>
      </main>

      <footer className="relative z-10 px-6 py-5 text-center text-xs text-white/65">
        Aurelia Grand Hotel &middot; Internal Operations
      </footer>
    </div>
  );
}
