import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CalendarX2, Check, Clock, Users } from 'lucide-react';
import { ErrorBanner } from '../components/ErrorBanner';
import { PageLoader } from '../components/LoadingSkeleton';
import { RoomImage } from '../components/RoomImage';
import { AvailabilityBadge } from '../components/StatusBadge';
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

  const initialCheckIn = searchParams.get('checkIn') ?? '';
  const initialCheckOut = searchParams.get('checkOut') ?? '';
  const initialGuests = Number(searchParams.get('guests') ?? '') || 1;

  const today = todayISO();
  const [checkIn, setCheckIn] = useState(
    isValidISODate(initialCheckIn) && initialCheckIn >= today ? initialCheckIn : '',
  );
  const [checkOut, setCheckOut] = useState(
    isValidISODate(initialCheckOut) && initialCheckOut > (initialCheckIn || today)
      ? initialCheckOut
      : '',
  );
  const [guests, setGuests] = useState(initialGuests);

  useEffect(() => {
    if (!Number.isInteger(numericId) || numericId <= 0) {
      setError('Invalid room identifier.');
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    setLoading(true);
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
            : 'Unable to load this room right now.',
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [numericId]);

  if (loading) {
    return <PageLoader label="Loading suite details…" />;
  }

  if (error || !room) {
    return (
      <div className="editorial-container py-16">
        <Link
          to="/rooms"
          className="inline-flex items-center gap-2 text-xs font-medium uppercase tracking-[0.16em] text-mutedstone hover:text-espresso"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Rooms
        </Link>
        <div className="mt-8">
          <ErrorBanner
            title="Suite not found"
            message={error ?? 'This accommodation could not be located.'}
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
    <div className="py-10 lg:py-16">
      <div className="editorial-container">
        <Link
          to="/rooms"
          className="inline-flex items-center gap-2 text-xs font-medium uppercase tracking-[0.16em] text-mutedstone transition-colors hover:text-espresso"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to All Rooms
        </Link>

        {/* Hero Image */}
        <div className="mt-6 overflow-hidden rounded-sm border border-stoneborder bg-white shadow-card">
          <RoomImage
            src={room.imageUrl}
            alt={`${room.name} interior view`}
            aspectClassName="aspect-[16/9] max-h-[580px] w-full"
            eager
          />
        </div>

        {/* Details & Booking Sidebar */}
        <div className="mt-10 grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-start">
          {/* Main Column */}
          <div className="space-y-10 lg:col-span-7">
            <div className="border-b border-stoneborder pb-8">
              <div className="flex flex-wrap items-center gap-3">
                <span className="editorial-eyebrow">{room.roomType}</span>
                {!room.isAvailable && <AvailabilityBadge isAvailable={false} />}
              </div>
              <h1 className="mt-2.5 font-serif text-4xl leading-tight text-espresso sm:text-5xl">
                {room.name}
              </h1>

              <div className="mt-5 flex flex-wrap items-center gap-6 text-sm text-mutedstone">
                <span className="inline-flex items-center gap-2 tabular-nums">
                  <Users className="h-4 w-4 text-brass" strokeWidth={1.6} />
                  Up to {pluralize(room.maxGuests, 'guest')}
                </span>
                <span className="inline-flex items-center gap-2 tabular-nums">
                  <Clock className="h-4 w-4 text-brass" strokeWidth={1.6} />
                  Check-in 3:00 PM &middot; Check-out 11:00 AM
                </span>
              </div>

              <p className="mt-6 text-base leading-[1.85] text-mutedstone">
                {room.description}
              </p>
            </div>

            {/* Amenities */}
            <div>
              <h2 className="font-serif text-2xl text-espresso">Room Amenities</h2>
              {room.amenities.length > 0 ? (
                <ul className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {room.amenities.map((amenity) => (
                    <li
                      key={amenity}
                      className="flex items-center gap-3 rounded-sm border border-stoneborder bg-white px-4 py-3 text-sm text-espresso"
                    >
                      <Check className="h-4 w-4 shrink-0 text-brass" strokeWidth={1.75} />
                      <span>{amenity}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-sm text-mutedstone">
                  Full boutique amenities included with every stay.
                </p>
              )}
            </div>

            {/* Non-PII Upcoming Reserved Dates */}
            <div className="rounded-sm border border-stoneborder bg-white p-6 sm:p-7">
              <div className="flex items-center gap-2.5">
                <CalendarX2 className="h-5 w-5 text-brass" strokeWidth={1.6} />
                <h2 className="font-serif text-2xl text-espresso">Upcoming Reserved Dates</h2>
              </div>
              <p className="mt-2 text-sm text-mutedstone">
                For guest privacy, only unavailable date windows are displayed. Same-day
                check-out and check-in is welcome.
              </p>

              {room.bookedRanges.length === 0 ? (
                <p className="mt-5 rounded-sm bg-confirmed-bg/60 px-4 py-3 text-sm text-confirmed-ink">
                  This room currently has no upcoming reserved dates — wide open availability.
                </p>
              ) : (
                <ul className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {room.bookedRanges.map((range, idx) => (
                    <li
                      key={`${range.checkInDate}-${range.checkOutDate}-${idx}`}
                      className="flex items-center justify-between rounded-sm border border-stoneborder bg-alabaster px-4 py-2.5 text-sm text-espresso tabular-nums"
                    >
                      <span>{formatDateRange(range.checkInDate, range.checkOutDate)}</span>
                      <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-mutedstone">
                        Reserved
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {/* Sticky Quick-Book Sidebar */}
          <aside className="lg:sticky lg:top-28 lg:col-span-5" aria-label="Reserve this suite">
            <div className="rounded-sm border border-stoneborder bg-white p-6 shadow-card sm:p-8">
              <div className="flex items-baseline justify-between border-b border-stoneborder pb-5">
                <div>
                  <span className="font-serif text-3xl text-espresso tabular-nums">
                    {formatCurrencyExact(room.pricePerNight)}
                  </span>
                  <span className="ml-1.5 text-xs uppercase tracking-[0.14em] text-mutedstone">
                    / night
                  </span>
                </div>
                <span className="text-xs text-mutedstone tabular-nums">
                  Max {room.maxGuests}
                </span>
              </div>

              <div className="mt-6 space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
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
                      className="editorial-input tabular-nums"
                    />
                  </div>
                  <div>
                    <label htmlFor="detail-check-out" className="editorial-label">
                      Check-Out
                    </label>
                    <input
                      id="detail-check-out"
                      type="date"
                      min={checkIn ? addDaysISO(checkIn, 1) : addDaysISO(today, 1)}
                      value={checkOut}
                      onChange={(e) => setCheckOut(e.target.value)}
                      className="editorial-input tabular-nums"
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
                    className="editorial-input tabular-nums"
                  >
                    {Array.from({ length: room.maxGuests }, (_, idx) => idx + 1).map((n) => (
                      <option key={n} value={n}>
                        {pluralize(n, 'Guest')}
                      </option>
                    ))}
                  </select>
                </div>

                {nights > 0 && (
                  <div className="rounded-sm border border-stoneborder bg-alabaster p-4 text-sm">
                    <div className="flex items-center justify-between text-mutedstone tabular-nums">
                      <span>
                        {formatCurrencyExact(room.pricePerNight)} &times;{' '}
                        {pluralize(nights, 'night')}
                      </span>
                      <span>{formatCurrencyExact(estimate)}</span>
                    </div>
                    <div className="mt-2.5 flex items-baseline justify-between border-t border-stoneborder pt-2.5">
                      <span className="text-xs font-medium uppercase tracking-[0.14em] text-espresso">
                        Estimated Total
                      </span>
                      <span className="font-serif text-2xl text-espresso tabular-nums">
                        {formatCurrencyExact(estimate)}
                      </span>
                    </div>
                  </div>
                )}

                {room.isAvailable ? (
                  <Link to={bookHref} className="btn-primary w-full py-3.5">
                    Book Now
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                ) : (
                  <button type="button" disabled className="btn-primary w-full py-3.5">
                    Currently Unavailable
                  </button>
                )}

                <p className="text-center text-xs text-mutedstone">
                  Final total is confirmed on the server when completing your reservation.
                </p>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
