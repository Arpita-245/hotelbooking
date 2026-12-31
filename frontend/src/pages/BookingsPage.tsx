import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, KeyRound, Search, ShieldCheck, XCircle } from 'lucide-react';
import { BookingReceipt } from '../components/BookingReceipt';
import { ConfirmModal } from '../components/ConfirmModal';
import { EmptyState } from '../components/EmptyState';
import { ErrorBanner } from '../components/ErrorBanner';
import { TableSkeleton } from '../components/LoadingSkeleton';
import { StatusBadge } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { api, ApiClientError } from '../lib/api';
import { getBookingToken, saveBookingToken } from '../lib/bookingTokens';
import { formatDateRange } from '../lib/dates';
import { formatCurrencyExact, pluralize } from '../lib/format';
import type { Booking } from '../types/api';

export function BookingsPage() {
  const { user, loading: authLoading } = useAuth();

  // Guest Lookup state
  const [referenceCode, setReferenceCode] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [foundBooking, setFoundBooking] = useState<Booking | null>(null);

  // Authenticated user's stays
  const [myBookings, setMyBookings] = useState<Booking[]>([]);
  const [myLoading, setMyLoading] = useState(false);
  const [myError, setMyError] = useState<string | null>(null);
  const myAbortRef = useRef<AbortController | null>(null);
  const myReqRef = useRef(0);

  // Cancel modal shared across lookup & My Bookings
  const [cancelTarget, setCancelTarget] = useState<Booking | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);

  const loadMyBookings = useCallback(() => {
    if (!user) return;
    myAbortRef.current?.abort();
    const controller = new AbortController();
    myAbortRef.current = controller;
    const reqId = ++myReqRef.current;

    setMyLoading(true);
    setMyError(null);
    api
      .getMyBookings(controller.signal)
      .then((res) => {
        if (reqId === myReqRef.current) {
          setMyBookings(res.data);
        }
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        if (reqId === myReqRef.current) {
          setMyError(
            err instanceof ApiClientError
              ? err.message
              : 'Unable to load your reservations.',
          );
        }
      })
      .finally(() => {
        if (reqId === myReqRef.current) {
          setMyLoading(false);
        }
      });
  }, [user]);

  useEffect(() => {
    if (!authLoading && user) {
      loadMyBookings();
    } else if (!authLoading && !user) {
      myAbortRef.current?.abort();
      myReqRef.current += 1;
      setMyBookings([]);
      setMyLoading(false);
      setMyError(null);
    }
    return () => {
      myAbortRef.current?.abort();
    };
  }, [authLoading, user, loadMyBookings]);

  const handleLookup = async (e: FormEvent) => {
    e.preventDefault();
    setLookupError(null);
    setCancelError(null);

    const ref = referenceCode.trim().toUpperCase();
    const email = customerEmail.trim();
    if (!ref || !email) {
      setLookupError('Please enter both your booking reference code and confirmation email.');
      return;
    }

    setLookupLoading(true);
    try {
      const res = await api.lookupBooking({ referenceCode: ref, customerEmail: email });
      if (res.meta?.bookingToken) {
        saveBookingToken(res.data.referenceCode, res.meta.bookingToken);
      }
      setFoundBooking(res.data);
    } catch (err) {
      setFoundBooking(null);
      setLookupError(
        err instanceof ApiClientError
          ? err.message
          : 'No reservation matched that reference code and email.',
      );
    } finally {
      setLookupLoading(false);
    }
  };

  const handleConfirmCancel = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    setCancelError(null);

    try {
      const token = getBookingToken(cancelTarget.referenceCode);
      const res = await api.cancelBooking(cancelTarget.referenceCode, token);
      const updated = res.data;

      if (foundBooking && foundBooking.referenceCode === updated.referenceCode) {
        setFoundBooking(updated);
      }
      setMyBookings((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item)),
      );
      setCancelTarget(null);
    } catch (err) {
      setCancelError(
        err instanceof ApiClientError
          ? err.message
          : 'Could not cancel this reservation.',
      );
      setCancelTarget(null);
    } finally {
      setCancelling(false);
    }
  };

  return (
    <div className="py-12 lg:py-16">
      <div className="editorial-container space-y-14">
        {/* Header */}
        <header className="no-print max-w-2xl">
          <p className="editorial-eyebrow">Guest Portal</p>
          <h1 className="mt-2.5 font-serif text-4xl text-espresso sm:text-5xl">
            Manage Your Stays
          </h1>
          <p className="mt-3.5 text-sm leading-relaxed text-mutedstone sm:text-base">
            Retrieve a confirmed reservation using your reference code and email address, or
            sign in to view all stays associated with your account.
          </p>
        </header>

        {cancelError && (
          <ErrorBanner
            className="no-print"
            title="Cancellation failed"
            message={cancelError}
          />
        )}

        {/* Find My Booking Form */}
        <section className="no-print rounded-sm border border-stoneborder bg-white p-6 shadow-card sm:p-8">
          <div className="flex items-center gap-2.5">
            <KeyRound className="h-5 w-5 text-brass" strokeWidth={1.6} />
            <h2 className="font-serif text-2xl text-espresso">Find My Booking</h2>
          </div>
          <p className="mt-1.5 text-sm text-mutedstone">
            Exact reference code and email verification protect every guest&apos;s personal
            information.
          </p>

          <form
            onSubmit={(e) => void handleLookup(e)}
            noValidate
            className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-[1fr_1fr_auto] md:items-end"
          >
            <div>
              <label htmlFor="lookup-ref" className="editorial-label">
                Reference Code
              </label>
              <input
                id="lookup-ref"
                type="text"
                value={referenceCode}
                onChange={(e) => setReferenceCode(e.target.value.toUpperCase())}
                placeholder="AGH-2026-XXXXXX"
                className="editorial-input font-mono text-sm uppercase tracking-wider"
              />
            </div>

            <div>
              <label htmlFor="lookup-email" className="editorial-label">
                Confirmation Email
              </label>
              <input
                id="lookup-email"
                type="email"
                autoComplete="email"
                value={customerEmail}
                onChange={(e) => setCustomerEmail(e.target.value)}
                placeholder="you@example.com"
                className="editorial-input"
              />
            </div>

            <button
              type="submit"
              disabled={lookupLoading}
              className="btn-primary h-[42px] whitespace-nowrap px-7"
            >
              <Search className="h-4 w-4" />
              {lookupLoading ? 'Searching…' : 'Look Up Stay'}
            </button>
          </form>

          {lookupError && (
            <ErrorBanner
              className="mt-5"
              title="Reservation not found"
              message={lookupError}
            />
          )}
        </section>

        {/* Found Booking Receipt */}
        {foundBooking && (
          <section className="space-y-4">
            <div className="no-print flex items-center justify-between">
              <p className="editorial-eyebrow">Lookup Result</p>
              <button
                type="button"
                onClick={() => setFoundBooking(null)}
                className="text-xs font-medium text-mutedstone underline underline-offset-4 hover:text-espresso"
              >
                Clear result
              </button>
            </div>
            <BookingReceipt
              booking={foundBooking}
              cancelling={cancelling}
              onRequestCancel={() => setCancelTarget(foundBooking)}
            />
          </section>
        )}

        {/* Authenticated User's Reservations */}
        <section className="no-print space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-stoneborder pb-4">
            <div>
              <p className="editorial-eyebrow">Account History</p>
              <h2 className="mt-1 font-serif text-3xl text-espresso">My Reservations</h2>
            </div>
            {user && (
              <Link to="/rooms" className="btn-secondary px-4 py-2">
                Book Another Stay
              </Link>
            )}
          </div>

          {authLoading ? (
            <TableSkeleton rows={3} />
          ) : !user ? (
            <EmptyState
              title="Sign in to view your stay history"
              description="Guest accounts automatically gather every reservation linked to your email address for effortless receipt printing and cancellation."
              action={
                <Link to="/login?next=/bookings" className="btn-primary">
                  Sign In or Register
                </Link>
              }
            />
          ) : myLoading ? (
            <TableSkeleton rows={3} />
          ) : myError ? (
            <ErrorBanner
              title="Unable to load reservations"
              message={myError}
              onRetry={loadMyBookings}
            />
          ) : myBookings.length === 0 ? (
            <EmptyState
              title="No reservations yet"
              description="Once you reserve a suite with this account or email address, it will appear here automatically."
              action={
                <Link to="/rooms" className="btn-primary">
                  Explore Rooms &amp; Suites
                </Link>
              }
            />
          ) : (
            <div className="divide-y divide-stoneborder rounded-sm border border-stoneborder bg-white">
              {myBookings.map((booking) => (
                <article
                  key={booking.id}
                  className="flex flex-col gap-5 p-5 sm:p-6 lg:flex-row lg:items-center lg:justify-between"
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-mono text-xs font-medium tracking-wider text-espresso tabular-nums">
                        {booking.referenceCode}
                      </span>
                      <StatusBadge status={booking.status} />
                    </div>
                    <h3 className="font-serif text-xl text-espresso">{booking.roomName}</h3>
                    <p className="text-sm text-mutedstone tabular-nums">
                      {booking.roomType} &middot;{' '}
                      {formatDateRange(booking.checkInDate, booking.checkOutDate)} &middot;{' '}
                      {pluralize(booking.nights, 'night')} &middot;{' '}
                      {pluralize(booking.guests, 'guest')}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 lg:justify-end">
                    <div className="text-left lg:text-right">
                      <p className="font-serif text-2xl text-espresso tabular-nums">
                        {formatCurrencyExact(booking.totalAmount)}
                      </p>
                      <p className="text-[11px] uppercase tracking-[0.14em] text-mutedstone">
                        Total
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <Link
                        to={`/confirmation/${encodeURIComponent(booking.referenceCode)}`}
                        state={{ booking }}
                        className="btn-secondary px-4 py-2"
                      >
                        Receipt
                      </Link>
                      {booking.status === 'confirmed' && (
                        <button
                          type="button"
                          onClick={() => setCancelTarget(booking)}
                          className="inline-flex items-center gap-1.5 rounded-sm border border-rose-300 bg-white px-3.5 py-2 text-xs font-medium uppercase tracking-[0.12em] text-cancelled-ink transition-colors hover:bg-cancelled-bg"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          Cancel
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        {/* Protected Staff Management Callout */}
        <section className="no-print rounded-sm border border-stoneborder bg-white p-6 sm:p-8">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-4">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-sm border border-brass/50 bg-alabaster text-brass-text">
                <ShieldCheck className="h-5 w-5" strokeWidth={1.6} />
              </div>
              <div>
                <p className="editorial-eyebrow">Protected Access</p>
                <h2 className="mt-1 font-serif text-2xl text-espresso">
                  Staff Management Console
                </h2>
                <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-mutedstone">
                  The hotel-wide bookings ledger and room inventory controls are restricted to
                  authorized staff administrators to safeguard guest privacy.
                </p>
              </div>
            </div>

            <Link to="/admin" className="btn-accent shrink-0">
              Open Management
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </section>

        <ConfirmModal
          open={Boolean(cancelTarget)}
          title="Cancel this reservation?"
          description={
            cancelTarget
              ? `Booking ${cancelTarget.referenceCode} for ${cancelTarget.roomName} (${formatDateRange(cancelTarget.checkInDate, cancelTarget.checkOutDate)}) will be cancelled and its dates freed immediately.`
              : ''
          }
          confirmLabel="Yes, cancel booking"
          cancelLabel="Keep reservation"
          loading={cancelling}
          onConfirm={() => void handleConfirmCancel()}
          onClose={() => setCancelTarget(null)}
        />
      </div>
    </div>
  );
}
