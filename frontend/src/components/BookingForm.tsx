import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  Info,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api, ApiClientError } from '../lib/api';
import { saveBookingToken } from '../lib/bookingTokens';
import {
  addDaysISO,
  diffNights,
  findOverlappingRange,
  formatDateRange,
  isValidISODate,
  todayISO,
} from '../lib/dates';
import { calculateStayTotal, formatCurrencyExact, pluralize } from '../lib/format';
import type { BookedRange, Booking, Room } from '../types/api';
import { RoomImage } from './RoomImage';

interface BookingFormProps {
  rooms: Room[];
  initialRoomId?: number;
  initialCheckIn?: string;
  initialCheckOut?: string;
  initialGuests?: number;
  onSuccess: (booking: Booking) => void;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function BookingForm({
  rooms,
  initialRoomId,
  initialCheckIn,
  initialCheckOut,
  initialGuests,
  onSuccess,
}: BookingFormProps) {
  const { user } = useAuth();
  const today = todayISO();

  const defaultRoomId =
    initialRoomId && rooms.some((r) => r.id === initialRoomId)
      ? initialRoomId
      : (rooms[0]?.id ?? 0);

  const [roomId, setRoomId] = useState<number>(defaultRoomId);
  const [customerName, setCustomerName] = useState(user?.fullName ?? '');
  const [customerEmail, setCustomerEmail] = useState(user?.email ?? '');
  const [checkInDate, setCheckInDate] = useState(
    initialCheckIn && isValidISODate(initialCheckIn) && initialCheckIn >= today
      ? initialCheckIn
      : addDaysISO(today, 3),
  );
  const [checkOutDate, setCheckOutDate] = useState(() => {
    const start =
      initialCheckIn && isValidISODate(initialCheckIn) && initialCheckIn >= today
        ? initialCheckIn
        : addDaysISO(today, 3);
    if (initialCheckOut && isValidISODate(initialCheckOut) && initialCheckOut > start) {
      return initialCheckOut;
    }
    return addDaysISO(start, 3);
  });
  const [guests, setGuests] = useState<number>(initialGuests && initialGuests >= 1 ? initialGuests : 1);
  const [specialRequests, setSpecialRequests] = useState('');

  const [bookedRanges, setBookedRanges] = useState<BookedRange[]>([]);
  const [loadingRanges, setLoadingRanges] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<{ code: string; message: string } | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  // Keep user prefill in sync once auth resolves (only if user hasn't typed yet)
  useEffect(() => {
    if (user) {
      setCustomerName((prev) => prev || user.fullName);
      setCustomerEmail((prev) => prev || user.email);
    }
  }, [user]);

  const selectedRoom = useMemo(
    () => rooms.find((r) => r.id === roomId) ?? rooms[0] ?? null,
    [rooms, roomId],
  );

  // Clamp guests if room changes to smaller capacity
  useEffect(() => {
    if (selectedRoom && guests > selectedRoom.maxGuests) {
      setGuests(selectedRoom.maxGuests);
    }
  }, [selectedRoom, guests]);

  // Fetch non-PII reserved windows for selected room
  useEffect(() => {
    if (!selectedRoom) {
      setBookedRanges([]);
      return;
    }
    const controller = new AbortController();
    setLoadingRanges(true);
    api
      .getRoomById(selectedRoom.id, controller.signal)
      .then((res) => {
        if (!controller.signal.aborted) {
          setBookedRanges(res.data.bookedRanges);
        }
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        // Non-fatal: server will still enforce overlap protection on submit
        setBookedRanges([]);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingRanges(false);
      });
    return () => controller.abort();
  }, [selectedRoom]);

  const nights = useMemo(() => {
    const diff = diffNights(checkInDate, checkOutDate);
    return diff > 0 ? diff : 0;
  }, [checkInDate, checkOutDate]);

  const estimatedTotal = useMemo(() => {
    if (!selectedRoom || nights <= 0) return 0;
    return calculateStayTotal(selectedRoom.pricePerNight, nights);
  }, [selectedRoom, nights]);

  const overlappingRange = useMemo(
    () => findOverlappingRange(checkInDate, checkOutDate, bookedRanges),
    [checkInDate, checkOutDate, bookedRanges],
  );

  const getFieldError = (field: string): string | undefined => fieldErrors[field]?.[0];

  const handleCheckInChange = (value: string) => {
    setCheckInDate(value);
    setFormError(null);
    setFieldErrors((prev) => {
      const next = { ...prev };
      delete next.checkInDate;
      return next;
    });
    if (value && checkOutDate && checkOutDate <= value) {
      setCheckOutDate(addDaysISO(value, 1));
    }
  };

  const validateClient = (): Record<string, string[]> => {
    const errors: Record<string, string[]> = {};
    if (!selectedRoom) {
      errors.roomId = ['Please select a suite or room.'];
    }
    const trimmedName = customerName.trim();
    if (trimmedName.length < 2 || trimmedName.length > 120) {
      errors.customerName = ['Please enter the primary guest name (2–120 characters).'];
    }
    const trimmedEmail = customerEmail.trim();
    if (!EMAIL_RE.test(trimmedEmail) || trimmedEmail.length > 255) {
      errors.customerEmail = ['Please enter a valid email address for your receipt.'];
    }
    if (!isValidISODate(checkInDate) || checkInDate < today) {
      errors.checkInDate = ['Check-in date must be today or a future date.'];
    }
    if (!isValidISODate(checkOutDate) || checkOutDate <= checkInDate) {
      errors.checkOutDate = ['Check-out date must be at least one day after check-in.'];
    } else if (nights > 30) {
      errors.checkOutDate = ['Online reservations support stays up to 30 nights. Contact concierge for extended stays.'];
    }
    if (selectedRoom && (guests < 1 || guests > selectedRoom.maxGuests)) {
      errors.guests = [`Guests must be between 1 and ${selectedRoom.maxGuests} for this room.`];
    }
    if (specialRequests.length > 500) {
      errors.specialRequests = ['Special requests must be 500 characters or fewer.'];
    }
    return errors;
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setFormError(null);

    const clientErrors = validateClient();
    if (Object.keys(clientErrors).length > 0 || !selectedRoom) {
      setFieldErrors(clientErrors);
      setFormError({
        code: 'VALIDATION_ERROR',
        message: 'Please review the highlighted reservation details before continuing.',
      });
      return;
    }

    setFieldErrors({});
    setSubmitting(true);

    try {
      const trimmedRequests = specialRequests.trim();
      const response = await api.createBooking({
        roomId: selectedRoom.id,
        customerName: customerName.trim(),
        customerEmail: customerEmail.trim(),
        checkInDate,
        checkOutDate,
        guests,
        ...(trimmedRequests ? { specialRequests: trimmedRequests } : {}),
      });

      const booking = response.data;
      if (response.meta?.bookingToken) {
        saveBookingToken(booking.referenceCode, response.meta.bookingToken);
      }
      onSuccess(booking);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setFormError({ code: err.code, message: err.message });
        if (err.details) {
          setFieldErrors(err.details);
        }
        // Refresh reserved windows after a conflict so the user sees updated dates
        if (err.code === 'BOOKING_CONFLICT' && selectedRoom) {
          api
            .getRoomById(selectedRoom.id)
            .then((res) => setBookedRanges(res.data.bookedRanges))
            .catch(() => {});
        }
      } else {
        setFormError({
          code: 'UNKNOWN_ERROR',
          message: 'Unable to complete your reservation right now. Please try again.',
        });
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (!selectedRoom) return null;

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start"
    >
      {/* Left Column: Guest & Stay Details */}
      <div className="space-y-8 lg:col-span-7">
        {formError && (
          <div
            role="alert"
            className={`rounded-sm border px-5 py-4 ${
              formError.code === 'BOOKING_CONFLICT' || formError.code === 'ROOM_UNAVAILABLE'
                ? 'border-amber-300 bg-amber-50 text-amber-950'
                : 'border-rose-200 bg-rose-50 text-rose-950'
            }`}
          >
            <div className="flex items-start gap-3">
              <AlertTriangle
                className={`mt-0.5 h-5 w-5 shrink-0 ${
                  formError.code === 'BOOKING_CONFLICT' || formError.code === 'ROOM_UNAVAILABLE'
                    ? 'text-amber-700'
                    : 'text-cancelled-ink'
                }`}
              />
              <div>
                <p className="text-sm font-semibold">
                  {formError.code === 'BOOKING_CONFLICT'
                    ? 'Selected dates are no longer available'
                    : formError.code === 'ROOM_UNAVAILABLE'
                      ? 'Room currently unavailable'
                      : 'Could not confirm reservation'}
                </p>
                <p className="mt-1 text-sm leading-relaxed">{formError.message}</p>
              </div>
            </div>
          </div>
        )}

        {/* Section 1: Suite Selection */}
        <div className="rounded-sm border border-stoneborder bg-white p-6 sm:p-8">
          <p className="editorial-eyebrow">Step 01</p>
          <h2 className="mt-1.5 font-serif text-2xl text-espresso">Select Your Sanctuary</h2>

          <div className="mt-6 space-y-5">
            <div>
              <label htmlFor="booking-room" className="editorial-label">
                Room or Suite
              </label>
              <select
                id="booking-room"
                value={roomId}
                onChange={(e) => {
                  setRoomId(Number(e.target.value));
                  setFormError(null);
                }}
                aria-invalid={Boolean(getFieldError('roomId'))}
                className="editorial-input"
              >
                {rooms.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name} — {r.roomType} ({formatCurrencyExact(r.pricePerNight)}/night, up to{' '}
                    {r.maxGuests})
                  </option>
                ))}
              </select>
              {getFieldError('roomId') && (
                <p className="mt-1.5 text-xs text-cancelled-ink">{getFieldError('roomId')}</p>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label htmlFor="booking-check-in" className="editorial-label flex items-center gap-1.5">
                  <CalendarDays className="h-3.5 w-3.5 text-brass" />
                  Check-In
                </label>
                <input
                  id="booking-check-in"
                  type="date"
                  min={today}
                  value={checkInDate}
                  onChange={(e) => handleCheckInChange(e.target.value)}
                  aria-invalid={Boolean(getFieldError('checkInDate'))}
                  className="editorial-input tabular-nums"
                />
                {getFieldError('checkInDate') && (
                  <p className="mt-1.5 text-xs text-cancelled-ink">
                    {getFieldError('checkInDate')}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="booking-check-out" className="editorial-label flex items-center gap-1.5">
                  <CalendarDays className="h-3.5 w-3.5 text-brass" />
                  Check-Out
                </label>
                <input
                  id="booking-check-out"
                  type="date"
                  min={checkInDate ? addDaysISO(checkInDate, 1) : addDaysISO(today, 1)}
                  value={checkOutDate}
                  onChange={(e) => {
                    setCheckOutDate(e.target.value);
                    setFormError(null);
                    setFieldErrors((prev) => {
                      const next = { ...prev };
                      delete next.checkOutDate;
                      return next;
                    });
                  }}
                  aria-invalid={Boolean(getFieldError('checkOutDate'))}
                  className="editorial-input tabular-nums"
                />
                {getFieldError('checkOutDate') && (
                  <p className="mt-1.5 text-xs text-cancelled-ink">
                    {getFieldError('checkOutDate')}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="booking-guests" className="editorial-label flex items-center gap-1.5">
                  <Users className="h-3.5 w-3.5 text-brass" />
                  Guests
                </label>
                <select
                  id="booking-guests"
                  value={guests}
                  onChange={(e) => {
                    setGuests(Number(e.target.value));
                    setFieldErrors((prev) => {
                      const next = { ...prev };
                      delete next.guests;
                      return next;
                    });
                  }}
                  aria-invalid={Boolean(getFieldError('guests'))}
                  className="editorial-input tabular-nums"
                >
                  {Array.from({ length: selectedRoom.maxGuests }, (_, idx) => idx + 1).map((n) => (
                    <option key={n} value={n}>
                      {pluralize(n, 'Guest')}
                    </option>
                  ))}
                </select>
                {getFieldError('guests') && (
                  <p className="mt-1.5 text-xs text-cancelled-ink">{getFieldError('guests')}</p>
                )}
              </div>
            </div>

            {/* Live Overlap Warning (Non-PII) */}
            {overlappingRange && (
              <div
                role="status"
                className="flex items-start gap-2.5 rounded-sm border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-950"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                <span>
                  This suite already has a confirmed stay from{' '}
                  <strong className="tabular-nums">
                    {formatDateRange(overlappingRange.checkInDate, overlappingRange.checkOutDate)}
                  </strong>
                  . Please adjust your dates or select another room.
                </span>
              </div>
            )}

            {!loadingRanges && bookedRanges.length > 0 && !overlappingRange && (
              <div className="flex items-start gap-2.5 rounded-sm border border-stoneborder bg-alabaster px-4 py-3 text-xs text-mutedstone">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-brass" />
                <div>
                  <span className="font-medium text-espresso">Reserved dates: </span>
                  <span className="tabular-nums">
                    {bookedRanges
                      .slice(0, 4)
                      .map((r) => formatDateRange(r.checkInDate, r.checkOutDate))
                      .join(' · ')}
                  </span>
                  {bookedRanges.length > 4 && ` (+${bookedRanges.length - 4} more)`}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Section 2: Primary Guest */}
        <div className="rounded-sm border border-stoneborder bg-white p-6 sm:p-8">
          <p className="editorial-eyebrow">Step 02</p>
          <h2 className="mt-1.5 font-serif text-2xl text-espresso">Guest Details</h2>

          <div className="mt-6 space-y-5">
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div>
                <label htmlFor="booking-name" className="editorial-label">
                  Full Name *
                </label>
                <input
                  id="booking-name"
                  type="text"
                  autoComplete="name"
                  required
                  value={customerName}
                  onChange={(e) => {
                    setCustomerName(e.target.value);
                    setFieldErrors((prev) => {
                      const next = { ...prev };
                      delete next.customerName;
                      return next;
                    });
                  }}
                  placeholder="Elena Vance"
                  aria-invalid={Boolean(getFieldError('customerName'))}
                  className="editorial-input"
                />
                {getFieldError('customerName') && (
                  <p className="mt-1.5 text-xs text-cancelled-ink">
                    {getFieldError('customerName')}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="booking-email" className="editorial-label">
                  Email Address *
                </label>
                <input
                  id="booking-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={customerEmail}
                  onChange={(e) => {
                    setCustomerEmail(e.target.value);
                    setFieldErrors((prev) => {
                      const next = { ...prev };
                      delete next.customerEmail;
                      return next;
                    });
                  }}
                  placeholder="you@example.com"
                  aria-invalid={Boolean(getFieldError('customerEmail'))}
                  className="editorial-input"
                />
                {getFieldError('customerEmail') && (
                  <p className="mt-1.5 text-xs text-cancelled-ink">
                    {getFieldError('customerEmail')}
                  </p>
                )}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label htmlFor="booking-requests" className="editorial-label mb-0">
                  Special Requests <span className="font-normal normal-case tracking-normal text-stone-500">(Optional)</span>
                </label>
                <span className="text-[11px] text-mutedstone tabular-nums">
                  {specialRequests.length}/500
                </span>
              </div>
              <textarea
                id="booking-requests"
                rows={3}
                maxLength={500}
                value={specialRequests}
                onChange={(e) => setSpecialRequests(e.target.value)}
                placeholder="Late arrival time, feather-free bedding, quiet courtyard floor…"
                aria-invalid={Boolean(getFieldError('specialRequests'))}
                className="editorial-input mt-1.5 resize-y"
              />
              {getFieldError('specialRequests') && (
                <p className="mt-1.5 text-xs text-cancelled-ink">
                  {getFieldError('specialRequests')}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Submit on mobile appears nicely below form, on desktop also clearly accessible */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="flex items-center gap-2 text-xs text-mutedstone">
            <ShieldCheck className="h-4 w-4 shrink-0 text-brass" />
            Instant confirmation with protected reservation reference code.
          </p>
          <button
            type="submit"
            disabled={submitting || nights <= 0 || Boolean(overlappingRange)}
            className="btn-primary px-8 py-3.5"
          >
            {submitting ? 'Confirming Reservation…' : 'Confirm Reservation'}
          </button>
        </div>
      </div>

      {/* Right Column: Sticky Reservation Summary */}
      <aside className="lg:sticky lg:top-28 lg:col-span-5" aria-label="Reservation summary">
        <div className="overflow-hidden rounded-sm border border-stoneborder bg-white shadow-card">
          <RoomImage
            src={selectedRoom.imageUrl}
            alt={selectedRoom.name}
            aspectClassName="aspect-[16/10]"
          />

          <div className="p-6 sm:p-7">
            <p className="editorial-eyebrow">{selectedRoom.roomType}</p>
            <h3 className="mt-1.5 font-serif text-2xl text-espresso">{selectedRoom.name}</h3>
            <p className="mt-1 text-xs text-mutedstone tabular-nums">
              Accommodates up to {pluralize(selectedRoom.maxGuests, 'guest')}
            </p>

            <div className="mt-6 space-y-3 border-t border-stoneborder pt-5 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-mutedstone">Stay dates</span>
                <span className="font-medium text-espresso tabular-nums">
                  {nights > 0 ? formatDateRange(checkInDate, checkOutDate) : 'Select valid dates'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-mutedstone">Guests</span>
                <span className="font-medium text-espresso tabular-nums">
                  {pluralize(guests, 'guest')}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-mutedstone tabular-nums">
                  {formatCurrencyExact(selectedRoom.pricePerNight)} &times;{' '}
                  {pluralize(nights, 'night')}
                </span>
                <span className="font-medium text-espresso tabular-nums">
                  {formatCurrencyExact(estimatedTotal)}
                </span>
              </div>
            </div>

            <div className="mt-5 flex items-baseline justify-between border-t border-stoneborder pt-5">
              <div>
                <p className="text-xs font-medium uppercase tracking-[0.16em] text-espresso">
                  Estimated Total
                </p>
                <p className="mt-0.5 text-[11px] text-mutedstone">
                  Taxes &amp; final rate verified server-side
                </p>
              </div>
              <p className="font-serif text-3xl text-espresso tabular-nums">
                {formatCurrencyExact(estimatedTotal)}
              </p>
            </div>

            <div className="mt-5 space-y-2 rounded-sm bg-alabaster px-4 py-3.5 text-xs text-mutedstone">
              <p className="flex items-center gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-confirmed-ink" />
                Same-day checkout &amp; check-in supported.
              </p>
              <p className="flex items-center gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-confirmed-ink" />
                Final total is strictly calculated by the server upon booking.
              </p>
            </div>
          </div>
        </div>
      </aside>
    </form>
  );
}
