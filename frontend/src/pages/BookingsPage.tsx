import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  Hash,
  Loader2,
  Mail,
  Pencil,
  Printer,
  Search,
  Sparkles,
  Users,
  XCircle,
} from 'lucide-react';
import { BookingReceipt } from '../components/BookingReceipt';
import { ConfirmModal } from '../components/ConfirmModal';
import { EmptyState } from '../components/EmptyState';
import { ErrorBanner } from '../components/ErrorBanner';
import { TableSkeleton } from '../components/LoadingSkeleton';
import { ModifyBookingModal } from '../components/ModifyBookingModal';
import { RoomImage } from '../components/RoomImage';
import { StatusBadge } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { useRealtimeEvents } from '../hooks/useRealtimeEvents';
import { api, ApiClientError } from '../lib/api';
import { getBookingToken, saveBookingToken } from '../lib/bookingTokens';
import { formatDisplayDate, formatTimestamp } from '../lib/dates';
import { formatCurrencyExact, pluralize } from '../lib/format';
import type { Booking } from '../types/api';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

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
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const myAbortRef = useRef<AbortController | null>(null);
  const myReqRef = useRef(0);

  const [modifyTarget, setModifyTarget] = useState<Booking | null>(null);
  const [cancelTarget, setCancelTarget] = useState<Booking | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);

  const loadMyBookings = useCallback(
    (silent = false) => {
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
              err instanceof ApiClientError ? err.message : 'Unable to load your reservations.',
            );
          }
        })
        .finally(() => {
          if (reqId === myReqRef.current && !silent) {
            setMyLoading(false);
          }
        });
    },
    [user],
  );

  useEffect(() => {
    if (!authLoading && user) {
      loadMyBookings();
    } else if (!authLoading && !user) {
      myAbortRef.current?.abort();
      myReqRef.current += 1;
      setMyBookings([]);
      setMyLoading(false);
      setMyError(null);
      setFoundBooking((prev) => (prev && !getBookingToken(prev.referenceCode) ? null : prev));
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
      setLookupError('Please enter both your booking reference code and email address.');
      return;
    }
    if (ref.length < 6 || ref.length > 24) {
      setLookupError('Reference code must be between 6 and 24 characters.');
      return;
    }
    if (!EMAIL_RE.test(email)) {
      setLookupError('Please enter a valid email address.');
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
      setMyBookings((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      setCancelTarget(null);
    } catch (err) {
      setCancelError(
        err instanceof ApiClientError ? err.message : 'Could not cancel this reservation.',
      );
      setCancelTarget(null);
    } finally {
      setCancelling(false);
    }
  };

  return (
    <div className="subpage-shell">
      <div className="editorial-container space-y-10">
        <header className="no-print max-w-2xl">
          <p className="editorial-eyebrow">Reservations</p>
          <h1 className="mt-1.5 font-serif text-4xl leading-[1.06] text-ocean sm:text-5xl">
            My Stays
          </h1>
          <p className="mt-2.5 text-sm leading-relaxed text-slateink sm:text-base">
            Find your reservation with a booking reference, or sign in to view every stay linked
            to your account.
          </p>
        </header>

        {cancelError && (
          <ErrorBanner className="no-print" title="Cancellation failed" message={cancelError} />
        )}

        {/* Unauthenticated Balanced Two-Column Layout */}
        {!user ? (
          <section
            aria-label="Find your reservation or sign in"
            className="no-print grid grid-cols-1 items-stretch gap-6 lg:grid-cols-2"
          >
            {/* LEFT: Find Your Reservation */}
            <motion.div
              initial={{ opacity: 1, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
              className="flex flex-col justify-between rounded-[22px] border border-limestone bg-white p-7 shadow-card sm:p-9"
            >
              <div>
                <div className="flex items-center gap-3.5">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-teal-soft text-teal">
                    <Search className="h-5 w-5" strokeWidth={1.8} aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold tracking-[0.04em] text-teal-text">
                      Guest Lookup
                    </p>
                    <h2 className="font-serif text-3xl leading-none text-ocean sm:text-[34px]">
                      Find Your Reservation
                    </h2>
                  </div>
                </div>
                <p className="mt-4 text-sm leading-relaxed text-slateink">
                  Enter the reference code from your confirmation screen along with the email used
                  at booking.
                </p>

                <form onSubmit={(e) => void handleLookup(e)} noValidate className="mt-7 space-y-5">
                  <div>
                    <label htmlFor="lookup-ref" className="editorial-label">
                      Reference code
                    </label>
                    <div className="relative">
                      <Hash
                        className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slateink"
                        strokeWidth={1.7}
                        aria-hidden="true"
                      />
                      <input
                        id="lookup-ref"
                        type="text"
                        value={referenceCode}
                        onChange={(e) => {
                          setReferenceCode(e.target.value.toUpperCase());
                          setLookupError(null);
                        }}
                        placeholder="AGH-2027-XXXXXX"
                        className="editorial-input pl-10 font-mono uppercase tracking-wider"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="lookup-email" className="editorial-label">
                      Email address
                    </label>
                    <div className="relative">
                      <Mail
                        className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slateink"
                        strokeWidth={1.7}
                        aria-hidden="true"
                      />
                      <input
                        id="lookup-email"
                        type="email"
                        autoComplete="email"
                        value={customerEmail}
                        onChange={(e) => {
                          setCustomerEmail(e.target.value);
                          setLookupError(null);
                        }}
                        placeholder="you@example.com"
                        className="editorial-input pl-10"
                      />
                    </div>
                  </div>

                  {lookupError && (
                    <ErrorBanner title="Reservation not found" message={lookupError} />
                  )}

                  <button
                    type="submit"
                    disabled={lookupLoading}
                    className="btn-primary w-full py-3.5"
                  >
                    {lookupLoading ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        Finding booking...
                      </>
                    ) : (
                      <>
                        <Search className="h-4 w-4" aria-hidden="true" />
                        Find Booking
                      </>
                    )}
                  </button>
                </form>
              </div>

              <p className="mt-6 border-t border-limestone pt-4 text-xs text-slateink">
                Guest bookings are protected by exact reference code and email matching.
              </p>
            </motion.div>

            {/* RIGHT: Your Guest Account */}
            <motion.div
              initial={{ opacity: 1, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
              className="group relative flex min-h-[420px] flex-col justify-end overflow-hidden rounded-[22px] bg-ocean shadow-card"
            >
              <div className="absolute inset-0">
                <RoomImage
                  src="/images/room-deluxe-terrace.png"
                  alt="Sunlit coastal room opening to a sea-view terrace at Aurelia Grand"
                  aspectClassName="h-full w-full"
                  eager
                  highPriority
                  pictureClassName="transition-transform duration-700 ease-out group-hover:scale-[1.04]"
                />
              </div>
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-ocean-deep/95 via-ocean/70 to-ocean/20"
              />

              <div className="relative z-10 p-7 text-white sm:p-9">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-3 py-1 text-xs font-medium text-champagne backdrop-blur-sm">
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  Your Guest Account
                </span>

                <h2 className="mt-4 font-serif text-3xl leading-[1.08] text-white sm:text-4xl">
                  Welcome to your personal stay hub
                </h2>
                <p className="mt-2.5 text-sm leading-relaxed text-white/80">
                  Keep every booking, date change, and printable receipt together in one place.
                </p>

                <ul className="mt-5 space-y-2.5 text-sm text-white/90">
                  {[
                    'See upcoming and past reservations instantly',
                    'Modify dates or guest count with one click',
                    'Faster checkout on your next coastal stay',
                  ].map((item) => (
                    <li key={item} className="flex items-center gap-2.5">
                      <CheckCircle2
                        className="h-4 w-4 shrink-0 text-champagne"
                        strokeWidth={1.8}
                        aria-hidden="true"
                      />
                      {item}
                    </li>
                  ))}
                </ul>

                <div className="mt-7 flex flex-col gap-3 sm:flex-row">
                  <Link
                    to="/login?next=/bookings"
                    className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-white px-6 py-3.5 text-sm font-semibold text-ocean transition-all hover:bg-champagne"
                  >
                    Sign In
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                  <Link
                    to="/login?mode=register&next=/bookings"
                    className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-white/35 bg-white/10 px-6 py-3.5 text-sm font-semibold text-white backdrop-blur-sm transition-all hover:border-white hover:bg-white/20"
                  >
                    Create Account
                  </Link>
                </div>
              </div>
            </motion.div>
          </section>
        ) : (
          /* Compact Lookup Bar for Signed-In Guests */
          <section className="no-print rounded-[20px] border border-limestone bg-white p-5 shadow-card sm:p-6">
            <form
              onSubmit={(e) => void handleLookup(e)}
              noValidate
              className="flex flex-col gap-4 lg:flex-row lg:items-end"
            >
              <div className="flex-1">
                <label htmlFor="lookup-ref-auth" className="editorial-label">
                  Find another booking by reference
                </label>
                <input
                  id="lookup-ref-auth"
                  type="text"
                  value={referenceCode}
                  onChange={(e) => {
                    setReferenceCode(e.target.value.toUpperCase());
                    setLookupError(null);
                  }}
                  placeholder="AGH-2027-XXXXXX"
                  className="editorial-input font-mono uppercase tracking-wider"
                />
              </div>
              <div className="flex-1">
                <label htmlFor="lookup-email-auth" className="editorial-label">
                  Confirmation email
                </label>
                <input
                  id="lookup-email-auth"
                  type="email"
                  value={customerEmail}
                  onChange={(e) => {
                    setCustomerEmail(e.target.value);
                    setLookupError(null);
                  }}
                  placeholder="guest@example.com"
                  className="editorial-input"
                />
              </div>
              <button
                type="submit"
                disabled={lookupLoading}
                className="btn-secondary shrink-0 py-3"
              >
                {lookupLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Search className="h-4 w-4" aria-hidden="true" />
                )}
                Find Booking
              </button>
            </form>
            {lookupError && (
              <ErrorBanner className="mt-4" title="Reservation not found" message={lookupError} />
            )}
          </section>
        )}

        {/* Looked-Up Receipt */}
        {foundBooking && (
          <section className="space-y-4">
            <div className="no-print flex items-center justify-between">
              <p className="editorial-eyebrow">Found Reservation</p>
              <button
                type="button"
                onClick={() => setFoundBooking(null)}
                className="rounded-lg px-3 py-1.5 text-xs font-semibold text-slateink hover:bg-mist hover:text-ocean"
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

        {/* Authenticated Reservation Cards */}
        {user && (
          <section className="no-print space-y-5">
            <div className="flex flex-wrap items-end justify-between gap-4 border-b border-limestone pb-4">
              <div>
                <p className="editorial-eyebrow">Account Reservations</p>
                <h2 className="mt-1 font-serif text-3xl text-ocean sm:text-4xl">
                  Your Stays ({myBookings.length})
                </h2>
              </div>
              <Link to="/rooms" className="btn-accent px-5 py-2.5">
                Book Another Stay
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>

            {authLoading || myLoading ? (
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
                description="Once you reserve a room while signed in, it will appear here with full receipt and date-change controls."
                action={
                  <Link to="/rooms" className="btn-primary">
                    Browse Rooms &amp; Suites
                  </Link>
                }
              />
            ) : (
              <div className="space-y-5">
                {myBookings.map((booking, idx) => {
                  const isExpanded = expandedId === booking.id;
                  return (
                    <motion.article
                      key={booking.id}
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.35, delay: Math.min(idx * 0.05, 0.25) }}
                      className="overflow-hidden rounded-[22px] border border-limestone bg-white shadow-card transition-all duration-300 hover:shadow-card-hover"
                    >
                      <div className="grid grid-cols-1 lg:grid-cols-12">
                        {/* Room Photo */}
                        <div className="relative overflow-hidden bg-ocean lg:col-span-4">
                          <Link
                            to={`/confirmation/${encodeURIComponent(booking.referenceCode)}`}
                            state={{ booking }}
                            className="block h-full"
                          >
                            <RoomImage
                              src={booking.roomImageUrl}
                              alt={booking.roomName}
                              aspectClassName="aspect-[16/10] lg:h-full lg:aspect-auto lg:min-h-[220px]"
                              pictureClassName="transition-transform duration-700 hover:scale-[1.04]"
                            />
                          </Link>
                          <div className="pointer-events-none absolute left-4 top-4">
                            <StatusBadge status={booking.status} className="shadow-sm" />
                          </div>
                        </div>

                        {/* Booking Info & Timeline */}
                        <div className="flex flex-col justify-between p-6 lg:col-span-8">
                          <div>
                            <div className="flex flex-wrap items-start justify-between gap-3">
                              <div>
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="rounded-lg bg-mist px-2.5 py-1 font-mono text-xs font-semibold text-ocean tabular-nums">
                                    {booking.referenceCode}
                                  </span>
                                  <span className="text-xs font-medium text-teal-text">
                                    {booking.roomType}
                                  </span>
                                </div>
                                <h3 className="mt-2 font-serif text-3xl leading-tight text-ocean">
                                  {booking.roomName}
                                </h3>
                              </div>

                              <div className="text-left sm:text-right">
                                <p className="font-serif text-3xl font-medium text-ocean tabular-nums">
                                  {formatCurrencyExact(booking.totalAmount)}
                                </p>
                                <p className="text-xs text-slateink tabular-nums">
                                  {formatCurrencyExact(booking.pricePerNightSnapshot)} &times;{' '}
                                  {pluralize(booking.nights, 'night')}
                                </p>
                              </div>
                            </div>

                            {/* Visual Check-in / Check-out Timeline */}
                            <div className="mt-5 grid grid-cols-1 gap-3 rounded-2xl border border-limestone bg-porcelain p-4 sm:grid-cols-[1fr_auto_1fr_auto] sm:items-center">
                              <div>
                                <p className="text-[11px] font-medium text-slateink">Check-in</p>
                                <p className="mt-0.5 flex items-center gap-1.5 text-sm font-semibold text-ocean tabular-nums">
                                  <CalendarDays className="h-3.5 w-3.5 text-teal" aria-hidden="true" />
                                  {formatDisplayDate(booking.checkInDate)}
                                </p>
                              </div>

                              <div className="hidden flex-col items-center sm:flex">
                                <span className="rounded-full bg-teal-soft px-2.5 py-0.5 text-[11px] font-semibold text-teal-text tabular-nums">
                                  {pluralize(booking.nights, 'night')}
                                </span>
                                <span className="mt-1 h-px w-16 bg-bronze/70" aria-hidden="true" />
                              </div>

                              <div>
                                <p className="text-[11px] font-medium text-slateink">Check-out</p>
                                <p className="mt-0.5 flex items-center gap-1.5 text-sm font-semibold text-ocean tabular-nums">
                                  <CalendarDays className="h-3.5 w-3.5 text-teal" aria-hidden="true" />
                                  {formatDisplayDate(booking.checkOutDate)}
                                </p>
                              </div>

                              <div className="border-t border-limestone pt-2 sm:border-l sm:border-t-0 sm:pl-4 sm:pt-0">
                                <p className="text-[11px] font-medium text-slateink">Guests</p>
                                <p className="mt-0.5 flex items-center gap-1.5 text-sm font-semibold text-ocean tabular-nums">
                                  <Users className="h-3.5 w-3.5 text-teal" aria-hidden="true" />
                                  {pluralize(booking.guests, 'guest')}
                                </p>
                              </div>
                            </div>
                          </div>

                          {/* Card Actions */}
                          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                            <button
                              type="button"
                              onClick={() => setExpandedId(isExpanded ? null : booking.id)}
                              aria-expanded={isExpanded}
                              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slateink transition-colors hover:text-ocean"
                            >
                              {isExpanded ? 'Hide summary' : 'Stay summary'}
                              <ChevronDown
                                className={`h-3.5 w-3.5 transition-transform duration-200 ${
                                  isExpanded ? 'rotate-180' : ''
                                }`}
                                aria-hidden="true"
                              />
                            </button>

                            <div className="flex flex-wrap items-center gap-2">
                              <Link
                                to={`/confirmation/${encodeURIComponent(booking.referenceCode)}`}
                                state={{ booking }}
                                className="btn-secondary px-4 py-2 text-xs"
                              >
                                View Details
                              </Link>
                              <Link
                                to={`/confirmation/${encodeURIComponent(booking.referenceCode)}`}
                                state={{ booking, autoPrint: true }}
                                className="btn-sm border border-limestone bg-porcelain text-ocean hover:border-teal hover:bg-teal-soft"
                              >
                                <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                                Print Receipt
                              </Link>
                              {booking.status === 'confirmed' && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => setModifyTarget(booking)}
                                    aria-label={`Modify ${booking.referenceCode}`}
                                    className="btn-sm border border-teal/30 bg-teal-soft text-teal-text hover:bg-teal hover:text-white"
                                  >
                                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                                    Modify
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setCancelTarget(booking)}
                                    aria-label={`Cancel ${booking.referenceCode}`}
                                    className="btn-sm border border-cancelled-ink/25 bg-white text-cancelled-ink hover:bg-cancelled-bg"
                                  >
                                    <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                                    Cancel
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>

                      <AnimatePresence initial={false}>
                        {isExpanded && (
                          <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={{ opacity: 0, height: 0 }}
                            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                            className="overflow-hidden border-t border-limestone bg-porcelain/70"
                          >
                            <div className="grid grid-cols-1 gap-4 px-6 py-4 text-xs sm:grid-cols-3">
                              <div>
                                <p className="font-semibold text-ocean">Guest</p>
                                <p className="mt-1 text-slateink">{booking.customerName}</p>
                                <p className="text-slateink">{booking.customerEmail}</p>
                              </div>
                              <div>
                                <p className="font-semibold text-ocean">Booked</p>
                                <p className="mt-1 text-slateink tabular-nums">
                                  {formatTimestamp(booking.createdAt)}
                                </p>
                              </div>
                              <div>
                                <p className="font-semibold text-ocean">Special requests</p>
                                <p className="mt-1 text-slateink">
                                  {booking.specialRequests || 'None recorded'}
                                </p>
                              </div>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </motion.article>
                  );
                })}
              </div>
            )}
          </section>
        )}

        <ModifyBookingModal
          booking={modifyTarget}
          bookingToken={modifyTarget ? getBookingToken(modifyTarget.referenceCode) : null}
          onUpdated={(updated) => {
            if (foundBooking && foundBooking.referenceCode === updated.referenceCode) {
              setFoundBooking(updated);
            }
            setMyBookings((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
          }}
          onClose={() => setModifyTarget(null)}
        />

        <ConfirmModal
          open={Boolean(cancelTarget)}
          title="Cancel this reservation?"
          description={
            cancelTarget
              ? `Booking ${cancelTarget.referenceCode} for ${cancelTarget.roomName} will be cancelled and its dates freed immediately.`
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
