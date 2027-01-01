import { useEffect, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import gsap from 'gsap';
import { ArrowLeft, ArrowRight, CalendarX2, Check, Clock, Users } from 'lucide-react';
import { ErrorBanner } from '../components/ErrorBanner';
import { PageLoader } from '../components/LoadingSkeleton';
import { MagneticButton } from '../components/MagneticButton';
import { RoomImage } from '../components/RoomImage';
import { AvailabilityBadge } from '../components/StatusBadge';
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion';
import { useRealtimeEvents } from '../hooks/useRealtimeEvents';
import { api, ApiClientError } from '../lib/api';
import { addDaysISO, diffNights, formatDateRange, isValidISODate, todayISO } from '../lib/dates';
import { calculateStayTotal, formatCurrencyExact, pluralize } from '../lib/format';
import type { RoomDetail } from '../types/api';

export function RoomDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const numericId = Number(id);

  const [room, setRoom] = useState<RoomDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const heroWrapRef = useRef<HTMLDivElement>(null);
  const prefersReduced = usePrefersReducedMotion();

  const initialCheckIn = searchParams.get('checkIn') ?? '';
  const initialCheckOut = searchParams.get('checkOut') ?? '';
  const initialGuests = Number(searchParams.get('guests') ?? '') || 1;

  const today = todayISO();
  const safeInitialCheckIn =
    isValidISODate(initialCheckIn) && initialCheckIn >= today ? initialCheckIn : '';
  const [checkIn, setCheckIn] = useState(safeInitialCheckIn);
  const [checkOut, setCheckOut] = useState(
    safeInitialCheckIn && isValidISODate(initialCheckOut) && initialCheckOut > safeInitialCheckIn
      ? initialCheckOut
      : '',
  );
  const [guests, setGuests] = useState(initialGuests);
  const [reloadKey, setReloadKey] = useState(0);
  const silentReloadRef = useRef(false);

  useRealtimeEvents({
    onEvent: () => {
      silentReloadRef.current = true;
      setReloadKey((k) => k + 1);
    },
  });

  useEffect(() => {
    if (!Number.isInteger(numericId) || numericId <= 0) {
      setError('Invalid room identifier.');
      setLoading(false);
      return;
    }

    const silent = silentReloadRef.current;
    silentReloadRef.current = false;
    const controller = new AbortController();
    if (!silent) {
      setLoading(true);
    }
    setError(null);

    api
      .getRoomById(numericId, controller.signal)
      .then((res) => {
        setRoom(res.data);
        setGuests((prev) => Math.min(Math.max(1, prev), res.data.maxGuests));
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError(
          err instanceof ApiClientError
            ? err.message
            : 'Unable to load this residence right now.',
        );
      })
      .finally(() => {
        if (!controller.signal.aborted && !silent) setLoading(false);
      });

    return () => controller.abort();
  }, [numericId, reloadKey]);

  useEffect(() => {
    if (!room || !heroWrapRef.current || prefersReduced) return;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        heroWrapRef.current,
        { scale: 1.03, opacity: 0.92 },
        {
          scale: 1,
          opacity: 1,
          duration: 0.85,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
        },
      );
    }, heroWrapRef);
    return () => ctx.revert();
  }, [room, prefersReduced]);

  if (loading) {
    return <PageLoader label="Loading residence details" />;
  }

  if (error || !room) {
    return (
      <div className="editorial-container py-16">
        <Link
          to="/rooms"
          className="inline-flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.18em] text-slateink hover:text-ocean"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Residences
        </Link>
        <h1 className="mt-6 font-serif text-4xl text-ocean">Residence Unavailable</h1>
        <div className="mt-5">
          <ErrorBanner
            title="Residence not found"
            message={error ?? 'This accommodation could not be located.'}
            onRetry={
              Number.isInteger(numericId) && numericId > 0
                ? () => setReloadKey((k) => k + 1)
                : undefined
            }
          />
        </div>
      </div>
    );
  }

  const nights = checkIn && checkOut ? Math.max(0, diffNights(checkIn, checkOut)) : 0;
  const estimate = nights > 0 ? calculateStayTotal(room.pricePerNight, nights) : 0;

  const bookQuery = new URLSearchParams({ roomId: String(room.id) });
  if (checkIn) bookQuery.set('checkIn', checkIn);
  if (checkOut) bookQuery.set('checkOut', checkOut);
  if (guests) bookQuery.set('guests', String(guests));
  const bookHref = `/book?${bookQuery.toString()}`;

  return (
    <div className="subpage-shell">
      <div className="editorial-container">
        <Link
          to="/rooms"
          className="inline-flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.16em] text-slateink transition-colors hover:text-ocean"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={1.5} />
          Back to All Residences
        </Link>

        {/* Expansive Hero Photo with GSAP Clip Reveal */}
        <div ref={heroWrapRef} className="mt-5 overflow-hidden rounded-[22px] border border-limestone bg-mist shadow-card">
          <RoomImage
            src={room.imageUrl}
            alt={`${room.name} interior view`}
            aspectClassName="aspect-[16/10] sm:aspect-[16/9] max-h-[540px] min-h-[240px] w-full"
            eager
            highPriority
          />
        </div>

        {/* Content & Sticky Reservation Panel */}
        <div className="mt-8 grid grid-cols-1 gap-8 lg:mt-10 lg:grid-cols-12 lg:items-start lg:gap-10">
          <div className="space-y-9 lg:col-span-7">
            <div className="border-b border-limestone pb-8">
              <div className="flex flex-wrap items-center gap-3">
                <span className="editorial-eyebrow">{room.roomType}</span>
                {!room.isAvailable && <AvailabilityBadge isAvailable={false} />}
              </div>
              <h1 className="mt-2.5 font-serif text-4xl leading-[1.04] text-ocean sm:text-5xl">
                {room.name}
              </h1>

              {/* Horizontal Architectural Specs Ledger */}
              <dl className="mt-6 grid grid-cols-1 divide-y divide-limestone border-y border-limestone sm:grid-cols-3 sm:divide-x sm:divide-y-0">
                <div className="py-3.5 sm:pr-5">
                  <dt className="text-[11px] font-medium uppercase tracking-[0.16em] text-slateink">
                    Capacity
                  </dt>
                  <dd className="mt-1 flex items-center gap-2 text-sm font-medium text-ocean tabular-nums">
                    <Users className="h-4 w-4 text-bronze" strokeWidth={1.5} />
                    Up to {pluralize(room.maxGuests, 'guest')}
                  </dd>
                </div>
                <div className="py-3.5 sm:px-5">
                  <dt className="text-[11px] font-medium uppercase tracking-[0.16em] text-slateink">
                    Nightly Rate
                  </dt>
                  <dd className="mt-1 font-serif text-2xl leading-none text-ocean lining-nums tabular-nums">
                    {formatCurrencyExact(room.pricePerNight)}
                  </dd>
                </div>
                <div className="py-3.5 sm:pl-5">
                  <dt className="text-[11px] font-medium uppercase tracking-[0.16em] text-slateink">
                    Stay Hours
                  </dt>
                  <dd className="mt-1 flex items-center gap-2 text-sm font-medium text-ocean tabular-nums">
                    <Clock className="h-4 w-4 text-bronze" strokeWidth={1.5} />
                    3:00 PM / 11:00 AM
                  </dd>
                </div>
              </dl>

              <p className="mt-6 text-sm leading-[1.85] text-slateink sm:text-base">
                {room.description}
              </p>
            </div>

            {/* Amenities */}
            <div>
              <p className="editorial-eyebrow">Residence Appointments</p>
              <h2 className="mt-1.5 font-serif text-3xl text-ocean">Included Amenities</h2>
              {room.amenities.length > 0 ? (
                <ul className="mt-5 grid grid-cols-1 divide-y divide-limestone border-y border-limestone sm:grid-cols-2 sm:gap-x-8">
                  {room.amenities.map((amenity, idx) => (
                    <li
                      key={`${amenity}-${idx}`}
                      className="flex items-center gap-3 py-3 text-sm text-ocean"
                    >
                      <Check className="h-4 w-4 shrink-0 text-terracotta" strokeWidth={1.5} />
                      <span>{amenity}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-sm text-slateink">
                  Core coastal amenities included with every stay.
                </p>
              )}
            </div>

            {/* Non-PII Upcoming Reserved Dates */}
            <div className="border-t border-limestone pt-8">
              <div className="flex items-center gap-2.5">
                <CalendarX2 className="h-5 w-5 text-terracotta" strokeWidth={1.5} />
                <h2 className="font-serif text-3xl text-ocean">Upcoming Reserved Dates</h2>
              </div>
              <p className="mt-2 text-sm text-slateink">
                Only unavailable date windows are listed here to protect guest privacy.
                Same-day check-out and check-in is welcome.
              </p>

              {room.bookedRanges.length === 0 ? (
                <p className="mt-4 border-l-2 border-confirmed-ink bg-confirmed-bg px-4 py-3 text-sm text-confirmed-ink">
                  No upcoming reserved dates on record for this residence.
                </p>
              ) : (
                <ul className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {room.bookedRanges.map((range, idx) => (
                    <li
                      key={`${range.checkInDate}-${range.checkOutDate}-${idx}`}
                      className="flex items-center justify-between border border-limestone bg-chalk px-4 py-2.5 text-sm text-ocean tabular-nums"
                    >
                      <span>{formatDateRange(range.checkInDate, range.checkOutDate)}</span>
                      <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-slateink">
                        Reserved
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {/* Sticky Reservation Panel */}
          <aside className="lg:sticky lg:top-[104px] lg:col-span-5" aria-label="Reserve this residence">
            <div className="rounded-[22px] border border-limestone bg-chalk p-6 shadow-card sm:p-7">
              <div className="flex items-baseline justify-between border-b border-limestone pb-4">
                <div>
                  <span className="font-serif text-4xl text-ocean lining-nums tabular-nums">
                    {formatCurrencyExact(room.pricePerNight)}
                  </span>
                  <span className="ml-2 text-[11px] uppercase tracking-[0.16em] text-slateink">
                    / night
                  </span>
                </div>
                <span className="text-xs text-slateink tabular-nums">
                  Max {room.maxGuests}
                </span>
              </div>

              <div className="mt-6 space-y-5">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="min-w-0">
                    <label htmlFor="detail-check-in" className="editorial-label">
                      Check-In
                    </label>
                    <input
                      id="detail-check-in"
                      type="date"
                      min={today}
                      value={checkIn}
                      onChange={(e) => {
                        const val = e.target.value;
                        setCheckIn(val);
                        if (val && checkOut && checkOut <= val) {
                          setCheckOut(addDaysISO(val, 1));
                        }
                      }}
                      className="editorial-input-underline tabular-nums"
                    />
                  </div>
                  <div className="min-w-0">
                    <label htmlFor="detail-check-out" className="editorial-label">
                      Check-Out
                    </label>
                    <input
                      id="detail-check-out"
                      type="date"
                      min={checkIn ? addDaysISO(checkIn, 1) : addDaysISO(today, 1)}
                      value={checkOut}
                      onChange={(e) => setCheckOut(e.target.value)}
                      className="editorial-input-underline tabular-nums"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="detail-guests" className="editorial-label">
                    Guests
                  </label>
                  <select
                    id="detail-guests"
                    value={guests}
                    onChange={(e) => setGuests(Number(e.target.value))}
                    className="editorial-input-underline tabular-nums"
                  >
                    {Array.from({ length: room.maxGuests }, (_, idx) => idx + 1).map((n) => (
                      <option key={n} value={n}>
                        {pluralize(n, 'Guest')}
                      </option>
                    ))}
                  </select>
                </div>

                {nights > 0 && (
                  <div className="border-t border-limestone pt-4 text-sm">
                    <div className="flex items-center justify-between text-slateink tabular-nums">
                      <span>
                        {formatCurrencyExact(room.pricePerNight)} &times;{' '}
                        {pluralize(nights, 'night')}
                      </span>
                      <span>{formatCurrencyExact(estimate)}</span>
                    </div>
                    <div className="mt-2.5 flex items-baseline justify-between">
                      <span className="text-[11px] font-medium uppercase tracking-[0.16em] text-ocean">
                        Estimated Total
                      </span>
                      <span className="font-serif text-3xl text-ocean lining-nums tabular-nums">
                        {formatCurrencyExact(estimate)}
                      </span>
                    </div>
                  </div>
                )}

                {room.isAvailable ? (
                  <MagneticButton className="w-full">
                    <Link to={bookHref} className="btn-primary w-full py-4">
                      Book Now
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  </MagneticButton>
                ) : (
                  <button type="button" disabled className="btn-primary w-full py-4">
                    Currently Unavailable
                  </button>
                )}

                <p className="text-center text-xs text-slateink">
                  Final rate verified on the server upon confirmation.
                </p>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
