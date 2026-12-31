import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, KeyRound, Pencil, Search, ShieldCheck, XCircle } from 'lucide-react';
import { BookingReceipt } from '../components/BookingReceipt';
import { ConfirmModal } from '../components/ConfirmModal';
import { EmptyState } from '../components/EmptyState';
import { ErrorBanner } from '../components/ErrorBanner';
import { TableSkeleton } from '../components/LoadingSkeleton';
import { ModifyBookingModal } from '../components/ModifyBookingModal';
import { StatusBadge } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { useRealtimeEvents } from '../hooks/useRealtimeEvents';
import { api, ApiClientError } from '../lib/api';
import { getBookingToken, saveBookingToken } from '../lib/bookingTokens';
import { formatDateRange } from '../lib/dates';
import { formatCurrencyExact, pluralize } from '../lib/format';
import type { Booking } from '../types/api';

export function BookingsPage() {
  const { user, loading: authLoading } = useAuth();

  const [referenceCode, setReferenceCode] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [foundBooking, setFoundBooking] = useState<Booking | null>(null);

  const [myBookings, setMyBookings] = useState<Booking[]>([]);
  const [myLoading, setMyLoading] = useState(false);
  const [myError, setMyError] = useState<string | null>(null);
  const myAbortRef = useRef<AbortController | null>(null);
  const myReqRef = useRef(0);

  const [modifyTarget, setModifyTarget] = useState<Booking | null>(null);
  const [cancelTarget, setCancelTarget] = useState<Booking | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);

  const loadMyBookings = useCallback((silent = false) => {
    if (!user) return;
    myAbortRef.current?.abort();
    const controller = new AbortController();
    myAbortRef.current = controller;
    const reqId = ++myReqRef.current;

    if (!silent) {
      setMyLoading(true);
    }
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
        if (reqId === myReqRef.current && !silent) {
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

  useRealtimeEvents({
    enabled: Boolean(user || foundBooking),
    onEvent: () => {
      if (user) loadMyBookings(true);
      if (foundBooking) {
        api
          .getBooking(foundBooking.referenceCode, getBookingToken(foundBooking.referenceCode))
          .then((res) => setFoundBooking(res.data))
          .catch(() => {
            // Preserve current folio if transient refresh fails.
          });
      }
    },
  });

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
    <div className="subpage-shell">
      <div className="editorial-container space-y-9 lg:space-y-11">
        <header className="no-print max-w-2xl">
          <p className="editorial-eyebrow">Guest Concierge Ledger</p>
          <h1 className="mt-2.5 font-serif text-4xl leading-[1.04] text-ocean sm:text-5xl">
            Manage Your Stays
          </h1>
          <p className="mt-3 text-sm leading-[1.8] text-slateink sm:text-base">
            Retrieve a confirmed folio with your reference code and email address, or sign
            in to review reservations linked to your account.
          </p>
        </header>

        {cancelError && (
          <ErrorBanner
            className="no-print"
            title="Cancellation failed"
            message={cancelError}
          />
        )}

        {/* Find My Booking */}
        <section className="no-print border-y border-limestone bg-chalk p-5 sm:p-7 lg:p-8">
          <div className="flex items-center gap-2.5">
            <KeyRound className="h-5 w-5 text-terracotta" strokeWidth={1.5} />
            <h2 className="font-serif text-3xl text-ocean">Find My Booking</h2>
          </div>
          <p className="mt-2 text-sm text-slateink">
            Exact reference code and email matching protects every guest record.
          </p>

          <form
            onSubmit={(e) => void handleLookup(e)}
            noValidate
            className="mt-7 grid grid-cols-1 gap-6 md:grid-cols-[1fr_1fr_auto] md:items-end"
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
                className="editorial-input-underline font-mono text-sm uppercase tracking-wider"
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
                className="editorial-input-underline"
              />
            </div>

            <button
              type="submit"
              disabled={lookupLoading}
              className="btn-primary min-h-[42px] whitespace-nowrap px-7 py-2.5"
            >
              <Search className="h-4 w-4" />
              {lookupLoading ? 'Searching...' : 'Look Up Stay'}
            </button>
          </form>

          {lookupError && (
            <ErrorBanner
              className="mt-6"
              title="Reservation not found"
              message={lookupError}
            />
          )}
        </section>

        {foundBooking && (
          <section className="space-y-4">
            <div className="no-print flex items-center justify-between">
              <p className="editorial-eyebrow">Retrieved Folio</p>
              <button
                type="button"
                onClick={() => setFoundBooking(null)}
                className="text-xs font-medium text-slateink underline underline-offset-4 hover:text-ocean"
              >
                Clear result
              </button>
            </div>
            <BookingReceipt
              booking={foundBooking}
              cancelling={cancelling}
              onRequestModify={() => setModifyTarget(foundBooking)}
              onRequestCancel={() => setCancelTarget(foundBooking)}
            />
          </section>
        )}

        {/* Authenticated User History */}
        <section className="no-print space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-limestone pb-4">
            <div>
              <p className="editorial-eyebrow">Account History</p>
              <h2 className="mt-1 font-serif text-4xl text-ocean">My Reservations</h2>
            </div>
            {user && (
              <Link to="/rooms" className="btn-secondary px-5 py-2.5">
                Book Another Stay
              </Link>
            )}
          </div>

          {authLoading ? (
            <TableSkeleton rows={3} />
          ) : !user ? (
            <EmptyState
              title="Sign in to view your stay history"
              description="Reservations created while signed in appear here automatically. Earlier guest stays can be retrieved above with your reference code and email."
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
              description="Once you reserve a residence with this account or email address, it will appear here automatically."
              action={
                <Link to="/rooms" className="btn-primary">
                  Explore Residences
                </Link>
              }
            />
          ) : (
            <div className="divide-y divide-limestone border border-limestone bg-chalk">
              {myBookings.map((booking) => (
                <article
                  key={booking.id}
                  className="flex flex-col gap-5 p-6 lg:flex-row lg:items-center lg:justify-between"
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="font-mono text-xs font-medium tracking-wider text-ocean tabular-nums">
                        {booking.referenceCode}
                      </span>
                      <StatusBadge status={booking.status} />
                    </div>
                    <h3 className="font-serif text-2xl text-ocean">{booking.roomName}</h3>
                    <p className="text-sm text-slateink tabular-nums">
                      {booking.roomType} &middot;{' '}
                      {formatDateRange(booking.checkInDate, booking.checkOutDate)} &middot;{' '}
                      {pluralize(booking.nights, 'night')} &middot;{' '}
                      {pluralize(booking.guests, 'guest')}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-5 lg:justify-end">
                    <div className="text-left lg:text-right">
                      <p className="font-serif text-3xl text-ocean tabular-nums">
                        {formatCurrencyExact(booking.totalAmount)}
                      </p>
                      <p className="text-[11px] uppercase tracking-[0.14em] text-slateink">
                        Total
                      </p>
                    </div>

                    <div className="flex items-center gap-2.5">
                      <Link
                        to={`/confirmation/${encodeURIComponent(booking.referenceCode)}`}
                        state={{ booking }}
                        className="btn-secondary px-4 py-2"
                      >
                        Folio
                      </Link>
                      {booking.status === 'confirmed' && (
                        <button
                          type="button"
                          onClick={() => setModifyTarget(booking)}
                          aria-label={`Modify ${booking.referenceCode}`}
                          className="btn-sm border border-bronze/70 bg-chalk text-ocean hover:border-ocean hover:bg-sand/60"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          Modify
                        </button>
                      )}
                      {booking.status === 'confirmed' && (
                        <button
                          type="button"
                          onClick={() => setCancelTarget(booking)}
                          aria-label={`Cancel ${booking.referenceCode}`}
                          className="btn-sm border border-cancelled-ink/35 bg-chalk text-cancelled-ink hover:bg-cancelled-bg"
                        >
                          <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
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
        <section className="no-print border border-limestone bg-sand/45 p-6 sm:p-7 lg:p-8">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-4">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center border border-bronze/70 bg-chalk text-ocean">
                <ShieldCheck className="h-5 w-5" strokeWidth={1.5} />
              </div>
              <div>
                <p className="editorial-eyebrow">Protected Access</p>
                <h2 className="mt-1 font-serif text-3xl text-ocean">
                  Staff Operations Console
                </h2>
                <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-slateink">
                  The property-wide booking ledger and room inventory controls require
                  authorized administrator credentials to safeguard guest records.
                </p>
              </div>
            </div>

            <Link to="/admin" className="btn-accent shrink-0">
              Open Console
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </section>

        <ModifyBookingModal
          booking={modifyTarget}
          bookingToken={modifyTarget ? getBookingToken(modifyTarget.referenceCode) : null}
          onUpdated={(updated) => {
            if (foundBooking && foundBooking.referenceCode === updated.referenceCode) {
              setFoundBooking(updated);
            }
            setMyBookings((prev) =>
              prev.map((item) => (item.id === updated.id ? updated : item)),
            );
          }}
          onClose={() => setModifyTarget(null)}
        />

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
