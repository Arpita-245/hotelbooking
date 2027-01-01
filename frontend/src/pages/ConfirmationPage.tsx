import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { CheckCircle2, Lock, Search } from 'lucide-react';
import { BookingReceipt } from '../components/BookingReceipt';
import { ConfirmModal } from '../components/ConfirmModal';
import { ErrorBanner } from '../components/ErrorBanner';
import { PageLoader } from '../components/LoadingSkeleton';
import { ModifyBookingModal } from '../components/ModifyBookingModal';
import { useAuth } from '../context/AuthContext';
import { api, ApiClientError } from '../lib/api';
import { getBookingToken, saveBookingToken } from '../lib/bookingTokens';
import type { Booking } from '../types/api';

interface LocationState {
  booking?: Booking;
  autoPrint?: boolean;
}

export function ConfirmationPage() {
  const { referenceCode = '' } = useParams<{ referenceCode: string }>();
  const location = useLocation();
  const navigate = useNavigate();
  const stateBooking = (location.state as LocationState | null)?.booking;
  const { user, loading: authLoading } = useAuth();

  const normalizedRef = referenceCode.trim().toUpperCase();
  const initializedRef = useRef<string>('');
  const autoPrintDoneRef = useRef(false);

  const [booking, setBooking] = useState<Booking | null>(() =>
    stateBooking && stateBooking.referenceCode.toUpperCase() === normalizedRef
      ? stateBooking
      : null,
  );
  const [loading, setLoading] = useState(!booking);
  const [error, setError] = useState<string | null>(null);
  const [needsLookup, setNeedsLookup] = useState(false);

  const [lookupEmail, setLookupEmail] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);

  const [modifyModalOpen, setModifyModalOpen] = useState(false);
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);

  useEffect(() => {
    if (!normalizedRef) {
      setBooking(null);
      setError('Missing reservation reference code.');
      setNeedsLookup(false);
      setLoading(false);
      initializedRef.current = '';
      return;
    }

    // Seed once per referenceCode when navigated with location.state.booking
    if (
      initializedRef.current !== normalizedRef &&
      stateBooking &&
      stateBooking.referenceCode.toUpperCase() === normalizedRef
    ) {
      initializedRef.current = normalizedRef;
      setBooking(stateBooking);
      setLoading(false);
      setNeedsLookup(false);
      setError(null);
      setCancelError(null);
      setLookupError(null);
      return;
    }

    if (authLoading) return;

    // Reset stale state if navigating directly from REF-A to REF-B
    if (initializedRef.current !== normalizedRef) {
      initializedRef.current = normalizedRef;
      setBooking(null);
      setCancelError(null);
      setLookupError(null);
      setLookupEmail('');
    } else if (!user && !getBookingToken(normalizedRef)) {
      // Session expired or logged out mid-session; hide protected folio immediately.
      setBooking(null);
      setNeedsLookup(true);
      return;
    } else {
      // Already initialized this referenceCode (e.g. after cancel or lookup)
      return;
    }

    const token = getBookingToken(normalizedRef);
    if (!token && !user) {
      setNeedsLookup(true);
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    setError(null);
    setNeedsLookup(false);

    api
      .getBooking(normalizedRef, token, controller.signal)
      .then((res) => {
        setBooking(res.data);
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        if (err instanceof ApiClientError && (err.status === 401 || err.status === 403)) {
          setNeedsLookup(true);
        } else {
          setError(
            err instanceof ApiClientError
              ? err.message
              : 'Unable to retrieve this reservation right now.',
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [normalizedRef, user, authLoading, stateBooking]);

  useEffect(() => {
    const wantsPrint = Boolean((location.state as LocationState | null)?.autoPrint);
    if (!wantsPrint || !booking || autoPrintDoneRef.current) return;
    autoPrintDoneRef.current = true;
    const timer = window.setTimeout(() => {
      window.print();
      navigate(location.pathname, { replace: true, state: null });
    }, 150);
    return () => window.clearTimeout(timer);
  }, [booking, location.pathname, location.state, navigate]);

  const handleLookup = async (e: FormEvent) => {
    e.preventDefault();
    setLookupError(null);
    if (!lookupEmail.trim()) {
      setLookupError('Please enter the email address used for this reservation.');
      return;
    }

    setLookupLoading(true);
    try {
      const res = await api.lookupBooking({
        referenceCode: normalizedRef,
        customerEmail: lookupEmail.trim(),
      });
      if (res.meta?.bookingToken) {
        saveBookingToken(res.data.referenceCode, res.meta.bookingToken);
      }
      setBooking(res.data);
      setNeedsLookup(false);
      initializedRef.current = res.data.referenceCode.toUpperCase();
      navigate(location.pathname, { replace: true, state: null });
    } catch (err) {
      setLookupError(
        err instanceof ApiClientError
          ? err.message
          : 'No reservation matched that reference code and email.',
      );
    } finally {
      setLookupLoading(false);
    }
  };

  const handleCancel = async () => {
    if (!booking) return;
    setCancelling(true);
    setCancelError(null);
    try {
      const token = getBookingToken(booking.referenceCode);
      const res = await api.cancelBooking(booking.referenceCode, token);
      setBooking(res.data);
      setCancelModalOpen(false);
      navigate(location.pathname, { replace: true, state: null });
    } catch (err) {
      setCancelError(
        err instanceof ApiClientError
          ? err.message
          : 'Unable to cancel reservation right now.',
      );
      setCancelModalOpen(false);
    } finally {
      setCancelling(false);
    }
  };

  if (loading) {
    return <PageLoader label="Retrieving reservation folio" />;
  }

  if (needsLookup) {
    return (
      <div className="subpage-shell editorial-container">
        <div className="folio-paper mx-auto max-w-lg rounded-[22px] border border-limestone p-7 shadow-editorial sm:p-9">
          <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-soft text-teal">
            <Lock className="h-5 w-5" strokeWidth={1.7} aria-hidden="true" />
          </div>
          <p className="editorial-eyebrow">Protected Reservation</p>
          <h1 className="mt-1.5 font-serif text-4xl text-ocean">Verify Your Email</h1>
          <p className="mt-3 text-sm leading-relaxed text-slateink">
            To protect guest privacy, enter the confirmation email associated with{' '}
            <strong className="font-mono text-xs text-ocean">{normalizedRef}</strong> to
            open or manage this folio.
          </p>

          {lookupError && (
            <ErrorBanner className="mt-5" title="Verification failed" message={lookupError} />
          )}

          <form onSubmit={(e) => void handleLookup(e)} noValidate className="mt-7 space-y-5">
            <div>
              <label htmlFor="verify-ref" className="editorial-label">
                Reference Code
              </label>
              <input
                id="verify-ref"
                type="text"
                readOnly
                value={normalizedRef}
                className="editorial-input-underline font-mono text-sm uppercase tracking-wider text-slateink"
              />
            </div>

            <div>
              <label htmlFor="verify-email" className="editorial-label">
                Confirmation Email
              </label>
              <input
                id="verify-email"
                type="email"
                required
                autoComplete="email"
                value={lookupEmail}
                onChange={(e) => setLookupEmail(e.target.value)}
                placeholder="you@example.com"
                className="editorial-input-underline"
              />
            </div>

            <button
              type="submit"
              disabled={lookupLoading}
              className="btn-primary w-full py-3.5"
            >
              <Search className="h-4 w-4" />
              {lookupLoading ? 'Verifying...' : 'Open Folio'}
            </button>
          </form>

          <p className="mt-6 text-center text-xs text-slateink">
            Have an account?{' '}
            <Link
              to={`/login?next=${encodeURIComponent(location.pathname)}`}
              className="font-medium text-terracotta-text underline underline-offset-4 hover:text-ocean"
            >
              Sign in instead
            </Link>
          </p>
        </div>
      </div>
    );
  }

  if (error || !booking) {
    return (
      <div className="editorial-container py-16">
        <h1 className="mb-5 font-serif text-4xl text-ocean">Reservation Unavailable</h1>
        <ErrorBanner
          title="Reservation unavailable"
          message={error ?? 'We could not locate a reservation with that reference code.'}
          onRetry={() => {
            initializedRef.current = '';
            setError(null);
            setLoading(true);
            api
              .getBooking(normalizedRef, getBookingToken(normalizedRef))
              .then((res) => {
                initializedRef.current = normalizedRef;
                setBooking(res.data);
              })
              .catch((err) => {
                if (err instanceof ApiClientError && (err.status === 401 || err.status === 403)) {
                  setNeedsLookup(true);
                } else {
                  setError(
                    err instanceof ApiClientError
                      ? err.message
                      : 'Unable to retrieve this reservation right now.',
                  );
                }
              })
              .finally(() => setLoading(false));
          }}
        />
        <div className="mt-6 flex flex-wrap gap-3">
          <Link to="/bookings" className="btn-primary">
            Find My Booking
          </Link>
          <Link to="/rooms" className="btn-secondary">
            Browse Residences
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="subpage-shell">
      <div className="editorial-container">
        <div className="no-print mb-8 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex items-start gap-4">
            {booking.status === 'confirmed' && (
              <div className="mt-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-confirmed-bg text-confirmed-ink">
                <CheckCircle2 className="h-5 w-5" strokeWidth={1.8} aria-hidden="true" />
              </div>
            )}
            <div>
              <p className="editorial-eyebrow">
                {booking.status === 'confirmed'
                  ? 'Reservation Confirmed'
                  : booking.status === 'checked_in'
                    ? 'Guest Checked In'
                    : booking.status === 'checked_out'
                      ? 'Stay Completed'
                      : 'Reservation Cancelled'}
              </p>
              <h1 className="mt-1.5 font-serif text-3xl leading-tight text-ocean sm:text-4xl">
                {booking.status === 'confirmed'
                  ? `Your stay is reserved, ${booking.customerName.split(' ')[0]}.`
                  : booking.status === 'checked_in'
                    ? `Welcome to Aurelia Grand, ${booking.customerName.split(' ')[0]}.`
                    : booking.status === 'checked_out'
                      ? 'Thank you for staying with us.'
                      : 'Your reservation has been cancelled.'}
              </h1>
              <p className="mt-1.5 text-sm text-slateink">
                {booking.status === 'confirmed'
                  ? 'Keep or print your reservation folio below for arrival.'
                  : booking.status === 'checked_in'
                    ? 'Your suite is currently occupied. Our concierge desk is available anytime.'
                    : booking.status === 'checked_out'
                      ? 'Your final reservation folio remains available for print.'
                      : 'These dates have been returned to general availability.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link to="/bookings" className="btn-secondary px-5 py-2.5">
              My Stays
            </Link>
            <Link to="/rooms" className="btn-primary px-5 py-2.5">
              Browse Residences
            </Link>
          </div>
        </div>

        {cancelError && (
          <ErrorBanner
            className="no-print mb-6"
            title="Cancellation could not be completed"
            message={cancelError}
          />
        )}

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        >
          <BookingReceipt
            booking={booking}
            cancelling={cancelling}
            onRequestModify={() => setModifyModalOpen(true)}
            onRequestCancel={() => setCancelModalOpen(true)}
          />
        </motion.div>

        <ModifyBookingModal
          booking={modifyModalOpen ? booking : null}
          bookingToken={getBookingToken(booking.referenceCode)}
          onUpdated={(updated) => setBooking(updated)}
          onClose={() => setModifyModalOpen(false)}
        />

        <ConfirmModal
          open={cancelModalOpen}
          title="Cancel this reservation?"
          description={`Booking ${booking.referenceCode} for ${booking.roomName} will be marked cancelled and those dates will immediately reopen for other guests.`}
          confirmLabel="Yes, cancel booking"
          cancelLabel="Keep reservation"
          loading={cancelling}
          onConfirm={() => void handleCancel()}
          onClose={() => setCancelModalOpen(false)}
        />
      </div>
    </div>
  );
}
