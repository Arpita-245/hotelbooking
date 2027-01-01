import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  Info,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api, ApiClientError, refreshAuthSessionStatus } from '../lib/api';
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
  const { user, clearSession } = useAuth();
  const today = todayISO();

  const [roomSwitched, setRoomSwitched] = useState(false);
  const requestedRoomMissing =
    !roomSwitched && Boolean(initialRoomId && !rooms.some((r) => r.id === initialRoomId));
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
  const [guests, setGuests] = useState<number>(
    initialGuests && initialGuests >= 1 ? initialGuests : 1,
  );
  const [specialRequests, setSpecialRequests] = useState('');

  const [bookedRanges, setBookedRanges] = useState<BookedRange[]>([]);
  const [loadingRanges, setLoadingRanges] = useState(false);
  const [rangesError, setRangesError] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<{ code: string; message: string } | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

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

  useEffect(() => {
    if (selectedRoom && guests > selectedRoom.maxGuests) {
      setGuests(selectedRoom.maxGuests);
    }
  }, [selectedRoom, guests]);

  useEffect(() => {
    if (!selectedRoom) {
      setBookedRanges([]);
      return;
    }
    const controller = new AbortController();
    setLoadingRanges(true);
    setRangesError(false);
    api
      .getRoomById(selectedRoom.id, controller.signal)
      .then((res) => {
        if (!controller.signal.aborted) {
          setBookedRanges(res.data.bookedRanges);
        }
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setBookedRanges([]);
        setRangesError(true);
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
      errors.roomId = ['Please select a residence.'];
    }
    const trimmedName = customerName.trim();
    if (trimmedName.length < 2 || trimmedName.length > 120) {
      errors.customerName = ['Enter the primary guest name (2 to 120 characters).'];
    }
    const trimmedEmail = customerEmail.trim();
    if (!EMAIL_RE.test(trimmedEmail) || trimmedEmail.length > 255) {
      errors.customerEmail = ['Enter a valid email address for your folio receipt.'];
    }
    if (!isValidISODate(checkInDate) || checkInDate < today) {
      errors.checkInDate = ['Check-in date must be today or a future date.'];
    }
    if (!isValidISODate(checkOutDate) || checkOutDate <= checkInDate) {
      errors.checkOutDate = ['Check-out date must be at least one day after check-in.'];
    } else if (nights > 30) {
      errors.checkOutDate = [
        'Online reservations support stays up to 30 nights. Contact concierge for extended stays.',
      ];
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
      if (user) {
        const status = await refreshAuthSessionStatus();
        if (status === 'unauthorized') {
          clearSession();
          setFormError({
            code: 'UNAUTHORIZED',
            message:
              'Your account session expired. Sign in again to link this stay to your account, or submit again to book as a guest.',
          });
          return;
        }
      }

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
      className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start lg:gap-10"
    >
      {/* Left: Architectural Reservation Form */}
      <div className="space-y-6 rounded-[22px] border border-limestone bg-chalk p-6 shadow-card sm:p-8 lg:col-span-7">
        {formError && (
          <div
            role="alert"
            className={`rounded-2xl border px-5 py-4 ${
              formError.code === 'BOOKING_CONFLICT' || formError.code === 'ROOM_UNAVAILABLE'
                ? 'border-terracotta/45 bg-terracotta-soft text-bark'
                : 'border-cancelled-ink/30 bg-cancelled-bg text-cancelled-ink'
            }`}
          >
            <div className="flex items-start gap-3">
              <AlertTriangle
                className={`mt-0.5 h-5 w-5 shrink-0 ${
                  formError.code === 'BOOKING_CONFLICT' || formError.code === 'ROOM_UNAVAILABLE'
                    ? 'text-terracotta'
                    : 'text-cancelled-ink'
                }`}
              />
              <div>
                <p className="text-sm font-semibold">
                  {formError.code === 'BOOKING_CONFLICT'
                    ? 'Selected dates are no longer available'
                    : formError.code === 'ROOM_UNAVAILABLE'
                      ? 'Residence currently unavailable'
                      : 'Could not confirm reservation'}
                </p>
                <p className="mt-1 text-sm leading-relaxed text-bark">{formError.message}</p>
              </div>
            </div>
          </div>
        )}

        {/* Step 1 */}
        <div className="pt-1">
          <p className="editorial-eyebrow">Step 1 &middot; Residence &amp; Dates</p>
          <h2 className="mt-2 font-serif text-3xl text-ocean">Select Your Stay</h2>

          <div className="mt-7 space-y-6">
            <div>
              <label htmlFor="booking-room" className="editorial-label">
                Room or Suite
              </label>
              <select
                id="booking-room"
                required
                value={roomId}
                onChange={(e) => {
                  setRoomId(Number(e.target.value));
                  setRoomSwitched(true);
                  setFormError(null);
                  setFieldErrors((prev) => {
                    const next = { ...prev };
                    delete next.roomId;
                    return next;
                  });
                }}
                aria-invalid={Boolean(getFieldError('roomId'))}
                aria-describedby={getFieldError('roomId') ? 'booking-room-error' : undefined}
                className="editorial-input-underline text-base"
              >
                {rooms.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name} ({r.roomType}, {formatCurrencyExact(r.pricePerNight)}/night, up to{' '}
                    {r.maxGuests})
                  </option>
                ))}
              </select>
              {getFieldError('roomId') && (
                <p id="booking-room-error" className="mt-1.5 text-xs text-cancelled-ink">
                  {getFieldError('roomId')}
                </p>
              )}
              {requestedRoomMissing && (
                <p role="status" className="mt-1.5 text-xs text-terracotta-text">
                  The requested residence is currently unavailable; please confirm your preferred suite above.
                </p>
              )}
              {rangesError && (
                <p role="status" className="mt-1.5 text-xs text-slateink">
                  Live occupied-date preview could not load. Final availability is verified atomically on submit.
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
              <div className="min-w-0">
                <label
                  htmlFor="booking-check-in"
                  className="editorial-label flex items-center gap-1.5"
                >
                  <CalendarDays className="h-3.5 w-3.5 shrink-0 text-terracotta" strokeWidth={1.5} />
                  Check-In
                </label>
                <input
                  id="booking-check-in"
                  type="date"
                  required
                  min={today}
                  value={checkInDate}
                  onChange={(e) => handleCheckInChange(e.target.value)}
                  aria-invalid={Boolean(getFieldError('checkInDate'))}
                  aria-describedby={
                    getFieldError('checkInDate') ? 'booking-check-in-error' : undefined
                  }
                  className="editorial-input-underline tabular-nums"
                />
                {getFieldError('checkInDate') && (
                  <p id="booking-check-in-error" className="mt-1.5 text-xs text-cancelled-ink">
                    {getFieldError('checkInDate')}
                  </p>
                )}
              </div>

              <div className="min-w-0">
                <label
                  htmlFor="booking-check-out"
                  className="editorial-label flex items-center gap-1.5"
                >
                  <CalendarDays className="h-3.5 w-3.5 shrink-0 text-terracotta" strokeWidth={1.5} />
                  Check-Out
                </label>
                <input
                  id="booking-check-out"
                  type="date"
                  required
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
                  aria-describedby={
                    getFieldError('checkOutDate') ? 'booking-check-out-error' : undefined
                  }
                  className="editorial-input-underline tabular-nums"
                />
                {getFieldError('checkOutDate') && (
                  <p id="booking-check-out-error" className="mt-1.5 text-xs text-cancelled-ink">
                    {getFieldError('checkOutDate')}
                  </p>
                )}
              </div>

              <div className="min-w-0 sm:col-span-2 xl:col-span-1">
                <label
                  htmlFor="booking-guests"
                  className="editorial-label flex items-center gap-1.5"
                >
                  <Users className="h-3.5 w-3.5 shrink-0 text-terracotta" strokeWidth={1.5} />
                  Guests
                </label>
                <select
                  id="booking-guests"
                  required
                  value={guests}
                  onChange={(e) => {
                    setGuests(Number(e.target.value));
                    setFormError(null);
                    setFieldErrors((prev) => {
                      const next = { ...prev };
                      delete next.guests;
                      return next;
                    });
                  }}
                  aria-invalid={Boolean(getFieldError('guests'))}
                  aria-describedby={getFieldError('guests') ? 'booking-guests-error' : undefined}
                  className="editorial-input-underline tabular-nums"
                >
                  {Array.from({ length: selectedRoom.maxGuests }, (_, idx) => idx + 1).map((n) => (
                    <option key={n} value={n}>
                      {pluralize(n, 'Guest')}
                    </option>
                  ))}
                </select>
                {getFieldError('guests') && (
                  <p id="booking-guests-error" className="mt-1.5 text-xs text-cancelled-ink">
                    {getFieldError('guests')}
                  </p>
                )}
              </div>
            </div>

            {overlappingRange && (
              <div
                role="status"
                className="flex items-start gap-2.5 border border-terracotta/45 bg-terracotta-soft px-4 py-3 text-xs text-bark"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-terracotta" />
                <span>
                  This residence already has a confirmed stay from{' '}
                  <strong className="tabular-nums">
                    {formatDateRange(overlappingRange.checkInDate, overlappingRange.checkOutDate)}
                  </strong>
                  . Adjust your dates or choose another room.
                </span>
              </div>
            )}

            {!loadingRanges && bookedRanges.length > 0 && !overlappingRange && (
              <div className="flex items-start gap-2.5 border-l-2 border-bronze bg-chalk px-4 py-3 text-xs text-slateink">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-ocean" />
                <div>
                  <span className="font-medium text-ocean">Reserved dates: </span>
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

        {/* Step 2 */}
        <div className="border-t border-limestone pt-8">
          <p className="editorial-eyebrow">Step 2 &middot; Guest Details</p>
          <h2 className="mt-2 font-serif text-3xl text-ocean">Primary Guest Details</h2>

          <div className="mt-7 space-y-6">
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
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
                    setFormError(null);
                    setFieldErrors((prev) => {
                      const next = { ...prev };
                      delete next.customerName;
                      return next;
                    });
                  }}
                  placeholder="Elena Vance"
                  aria-invalid={Boolean(getFieldError('customerName'))}
                  aria-describedby={
                    getFieldError('customerName') ? 'booking-name-error' : undefined
                  }
                  className="editorial-input-underline"
                />
                {getFieldError('customerName') && (
                  <p id="booking-name-error" className="mt-1.5 text-xs text-cancelled-ink">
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
                    setFormError(null);
                    setFieldErrors((prev) => {
                      const next = { ...prev };
                      delete next.customerEmail;
                      return next;
                    });
                  }}
                  placeholder="you@example.com"
                  aria-invalid={Boolean(getFieldError('customerEmail'))}
                  aria-describedby={
                    getFieldError('customerEmail') ? 'booking-email-error' : undefined
                  }
                  className="editorial-input-underline"
                />
                {getFieldError('customerEmail') && (
                  <p id="booking-email-error" className="mt-1.5 text-xs text-cancelled-ink">
                    {getFieldError('customerEmail')}
                  </p>
                )}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label htmlFor="booking-requests" className="editorial-label mb-0">
                  Special Requests{' '}
                  <span className="font-normal normal-case tracking-normal text-slateink">
                    (Optional)
                  </span>
                </label>
                <span className="text-[11px] text-slateink tabular-nums">
                  {specialRequests.length}/500
                </span>
              </div>
              <textarea
                id="booking-requests"
                rows={3}
                maxLength={500}
                value={specialRequests}
                onChange={(e) => {
                  setSpecialRequests(e.target.value);
                  setFormError(null);
                  setFieldErrors((prev) => {
                    const next = { ...prev };
                    delete next.specialRequests;
                    return next;
                  });
                }}
                placeholder="Late arrival time, feather-free bedding, quiet courtyard level..."
                aria-invalid={Boolean(getFieldError('specialRequests'))}
                aria-describedby={
                  getFieldError('specialRequests') ? 'booking-requests-error' : undefined
                }
                className="editorial-input-underline mt-1.5 resize-y"
              />
              {getFieldError('specialRequests') && (
                <p id="booking-requests-error" className="mt-1.5 text-xs text-cancelled-ink">
                  {getFieldError('specialRequests')}
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-4 border-t border-limestone pt-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="flex items-center gap-2 text-xs text-slateink">
            <ShieldCheck className="h-4 w-4 shrink-0 text-ocean" strokeWidth={1.6} />
            Protected reservation folio issued immediately on confirmation.
          </p>
          <button
            type="submit"
            disabled={submitting || nights <= 0 || Boolean(overlappingRange)}
            className="btn-primary px-9 py-3.5"
          >
            {submitting ? 'Confirming Stay...' : 'Confirm Reservation'}
          </button>
        </div>
      </div>

      {/* Right: Sticky Live Folio Estimate */}
      <aside className="lg:sticky lg:top-[104px] lg:col-span-5" aria-label="Reservation summary">
        <div className="overflow-hidden rounded-[22px] border border-limestone bg-chalk shadow-card">
          <RoomImage
            src={selectedRoom.imageUrl}
            alt={selectedRoom.name}
            aspectClassName="aspect-[16/10]"
            eager
          />

          <div className="p-6 sm:p-8">
            <p className="editorial-eyebrow">{selectedRoom.roomType}</p>
            <h3 className="mt-1.5 font-serif text-3xl leading-tight text-ocean">
              {selectedRoom.name}
            </h3>
            <p className="mt-1 text-xs text-slateink tabular-nums">
              Accommodates up to {pluralize(selectedRoom.maxGuests, 'guest')}
            </p>

            <div className="mt-6 space-y-3 border-t border-limestone pt-5 text-sm">
              <div className="flex items-center justify-between gap-3">
                <span className="text-slateink">Stay dates</span>
                <span className="text-right font-medium text-ocean tabular-nums">
                  {nights > 0 ? formatDateRange(checkInDate, checkOutDate) : 'Select dates'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slateink">Guests</span>
                <span className="font-medium text-ocean tabular-nums">
                  {pluralize(guests, 'guest')}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slateink tabular-nums">
                  {formatCurrencyExact(selectedRoom.pricePerNight)} &times;{' '}
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.span
                      key={`nights-${nights}`}
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.16 }}
                      className="inline-block"
                    >
                      {pluralize(nights, 'night')}
                    </motion.span>
                  </AnimatePresence>
                </span>
                <span className="font-medium text-ocean tabular-nums">
                  {formatCurrencyExact(estimatedTotal)}
                </span>
              </div>
            </div>

            <div className="mt-5 flex items-baseline justify-between border-t border-limestone pt-5">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-ocean">
                  Estimated Total
                </p>
                <p className="mt-0.5 text-[11px] text-slateink">
                  Final rate verified server-side
                </p>
              </div>
              <div className="overflow-hidden">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.p
                    key={`total-${estimatedTotal}-${selectedRoom.id}`}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                    className="font-serif text-4xl text-ocean lining-nums tabular-nums"
                  >
                    {formatCurrencyExact(estimatedTotal)}
                  </motion.p>
                </AnimatePresence>
              </div>
            </div>

            <div className="mt-6 space-y-2 border-t border-limestone pt-5 text-xs text-slateink">
              <p className="flex items-center gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-confirmed-ink" />
                Same-day check-out and check-in supported.
              </p>
              <p className="flex items-center gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-confirmed-ink" strokeWidth={1.5} />
                Live availability prevents overlapping stays.
              </p>
            </div>
          </div>
        </div>
      </aside>
    </form>
  );
}
