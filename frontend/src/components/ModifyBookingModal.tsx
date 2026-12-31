import { useEffect, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { api, ApiClientError } from '../lib/api';
import { addDaysISO, diffNights, todayISO } from '../lib/dates';
import { calculateStayTotal, formatCurrencyExact, pluralize } from '../lib/format';
import type { Booking, Room } from '../types/api';
import { ErrorBanner } from './ErrorBanner';
import { useSmoothScroll } from './SmoothScroll';

interface ModifyBookingModalProps {
  booking: Booking | null;
  bookingToken?: string | null;
  onUpdated: (updated: Booking) => void;
  onClose: () => void;
}

export function ModifyBookingModal({
  booking,
  bookingToken,
  onUpdated,
  onClose,
}: ModifyBookingModalProps) {
  const { pause, resume } = useSmoothScroll();
  const today = todayISO();

  const [rooms, setRooms] = useState<Room[]>([]);
  const [roomId, setRoomId] = useState<number>(0);
  const [checkInDate, setCheckInDate] = useState('');
  const [checkOutDate, setCheckOutDate] = useState('');
  const [guests, setGuests] = useState(1);
  const [specialRequests, setSpecialRequests] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!booking) return;
    setRoomId(booking.roomId);
    setCheckInDate(booking.checkInDate);
    setCheckOutDate(booking.checkOutDate);
    setGuests(booking.guests);
    setSpecialRequests(booking.specialRequests ?? '');
    setError(null);

    const controller = new AbortController();
    api
      .getRooms({}, controller.signal)
      .then((res) => setRooms(res.data))
      .catch(() => {
        // Keep current room selectable via booking metadata
      });

    return () => controller.abort();
  }, [booking]);

  useEffect(() => {
    if (!booking) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    pause();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) {
        onClose();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
      resume();
    };
  }, [booking, saving, onClose, pause, resume]);

  if (!booking) return null;

  const selectedRoom = rooms.find((r) => r.id === roomId);
  const maxGuests = selectedRoom?.maxGuests ?? Math.max(booking.guests, 4);
  const ratePerNight =
    roomId === booking.roomId
      ? booking.pricePerNightSnapshot
      : (selectedRoom?.pricePerNight ?? booking.pricePerNightSnapshot);
  const nights = checkInDate && checkOutDate ? Math.max(0, diffNights(checkInDate, checkOutDate)) : 0;
  const estimate = nights > 0 ? calculateStayTotal(ratePerNight, nights) : 0;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    if (!checkInDate || !checkOutDate || checkOutDate <= checkInDate) {
      setError('Check-out date must be after check-in date.');
      return;
    }

    setSaving(true);
    try {
      const res = await api.modifyBooking(
        booking.referenceCode,
        {
          roomId,
          checkInDate,
          checkOutDate,
          guests,
          specialRequests: specialRequests.trim() || null,
        },
        bookingToken,
      );
      onUpdated(res.data);
      onClose();
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : 'Unable to modify reservation. Please try again.',
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modify-booking-title"
    >
      <div
        className="absolute inset-0 bg-ocean-deep/60 backdrop-blur-[2px]"
        onClick={() => {
          if (!saving) onClose();
        }}
        aria-hidden="true"
      />
      <div
        data-lenis-prevent
        className="relative z-10 w-full max-w-lg border border-limestone bg-chalk p-6 shadow-floating sm:p-8"
      >
        <button
          type="button"
          onClick={onClose}
          disabled={saving}
          aria-label="Close modify reservation dialog"
          className="absolute right-4 top-4 p-1.5 text-slateink hover:bg-sand/70 hover:text-ocean disabled:opacity-50"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>

        <p className="editorial-eyebrow">Modify Stay &middot; {booking.referenceCode}</p>
        <h2 id="modify-booking-title" className="mt-1.5 font-serif text-3xl text-ocean">
          Update Reservation Details
        </h2>

        {error && <ErrorBanner className="mt-4" title="Modification failed" message={error} />}

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-6 space-y-5">
          <div>
            <label htmlFor="modify-room" className="editorial-label">
              Residence
            </label>
            <select
              id="modify-room"
              value={roomId}
              onChange={(e) => setRoomId(Number(e.target.value))}
              className="editorial-input-underline"
            >
              {rooms.length === 0 ? (
                <option value={booking.roomId}>
                  {booking.roomName} ({formatCurrencyExact(booking.pricePerNightSnapshot)}/night)
                </option>
              ) : (
                rooms.map((room) => (
                  <option key={room.id} value={room.id}>
                    {room.name} ({room.roomType}, {formatCurrencyExact(room.pricePerNight)}/night, up to{' '}
                    {room.maxGuests})
                  </option>
                ))
              )}
            </select>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="modify-check-in" className="editorial-label">
                Check-In
              </label>
              <input
                id="modify-check-in"
                type="date"
                min={today}
                required
                value={checkInDate}
                onChange={(e) => {
                  const next = e.target.value;
                  setCheckInDate(next);
                  if (next && checkOutDate && checkOutDate <= next) {
                    setCheckOutDate(addDaysISO(next, 1));
                  }
                }}
                className="editorial-input-underline tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="modify-check-out" className="editorial-label">
                Check-Out
              </label>
              <input
                id="modify-check-out"
                type="date"
                min={checkInDate ? addDaysISO(checkInDate, 1) : addDaysISO(today, 1)}
                required
                value={checkOutDate}
                onChange={(e) => setCheckOutDate(e.target.value)}
                className="editorial-input-underline tabular-nums"
              />
            </div>
          </div>

          <div>
            <label htmlFor="modify-guests" className="editorial-label">
              Guests
            </label>
            <select
              id="modify-guests"
              value={Math.min(guests, maxGuests)}
              onChange={(e) => setGuests(Number(e.target.value))}
              className="editorial-input-underline tabular-nums"
            >
              {Array.from({ length: maxGuests }, (_, idx) => idx + 1).map((n) => (
                <option key={n} value={n}>
                  {pluralize(n, 'Guest')}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="modify-requests" className="editorial-label">
              Special Requests
            </label>
            <textarea
              id="modify-requests"
              rows={2}
              maxLength={500}
              value={specialRequests}
              onChange={(e) => setSpecialRequests(e.target.value)}
              className="editorial-input-underline resize-y"
            />
          </div>

          {nights > 0 && (
            <div className="flex items-baseline justify-between border-t border-limestone pt-4">
              <span className="text-xs text-slateink tabular-nums">
                {formatCurrencyExact(ratePerNight)} &times; {pluralize(nights, 'night')} (verified on server)
              </span>
              <span className="font-serif text-3xl text-ocean tabular-nums">
                {formatCurrencyExact(estimate)}
              </span>
            </div>
          )}

          <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:justify-end">
            <button type="button" onClick={onClose} disabled={saving} className="btn-secondary px-5 py-2.5">
              Keep Current
            </button>
            <button type="submit" disabled={saving} className="btn-primary px-6 py-2.5">
              {saving ? 'Updating...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
