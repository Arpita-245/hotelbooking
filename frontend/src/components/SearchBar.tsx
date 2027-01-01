import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, CalendarDays, Users } from 'lucide-react';
import { addDaysISO, diffNights, todayISO } from '../lib/dates';

interface SearchBarProps {
  initialCheckIn?: string;
  initialCheckOut?: string;
  initialGuests?: number;
  className?: string;
}

/**
 * Modern coastal floating availability bar straddling the lower hero seam.
 */
export function SearchBar({
  initialCheckIn,
  initialCheckOut,
  initialGuests = 2,
  className = '',
}: SearchBarProps) {
  const navigate = useNavigate();
  const today = todayISO();

  const [checkIn, setCheckIn] = useState(initialCheckIn ?? addDaysISO(today, 3));
  const [checkOut, setCheckOut] = useState(initialCheckOut ?? addDaysISO(today, 6));
  const [guests, setGuests] = useState(initialGuests);
  const [error, setError] = useState<string | null>(null);

  const handleCheckInChange = (value: string) => {
    setCheckIn(value);
    setError(null);
    if (value && checkOut && checkOut <= value) {
      setCheckOut(addDaysISO(value, 1));
    }
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!checkIn || !checkOut) {
      setError('Select both check-in and check-out dates.');
      return;
    }
    if (checkIn < today) {
      setError('Check-in date cannot be in the past.');
      return;
    }
    if (checkOut <= checkIn) {
      setError('Check-out date must be after check-in.');
      return;
    }
    if (diffNights(checkIn, checkOut) > 30) {
      setError('Stays cannot exceed 30 nights.');
      return;
    }

    const params = new URLSearchParams({
      checkIn,
      checkOut,
      guests: String(guests),
    });
    navigate(`/rooms?${params.toString()}`);
  };

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      aria-label="Check suite availability"
      className={`relative z-20 overflow-hidden rounded-[20px] bg-white ${className}`}
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_0.8fr_auto] lg:items-stretch">
        <div className="min-w-0 border-b border-limestone px-5 py-4 sm:border-r lg:border-b-0 lg:px-6">
          <label
            htmlFor="hero-check-in"
            className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-slateink"
          >
            <CalendarDays className="h-3.5 w-3.5 shrink-0 text-teal" strokeWidth={1.8} aria-hidden="true" />
            Check-in
          </label>
          <input
            id="hero-check-in"
            type="date"
            min={today}
            value={checkIn}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? 'hero-search-error' : undefined}
            onChange={(e) => handleCheckInChange(e.target.value)}
            className="w-full min-w-0 rounded-lg border-0 bg-transparent p-0 text-sm font-semibold text-ocean tabular-nums focus:outline-none focus:ring-2 focus:ring-teal/25"
          />
        </div>

        <div className="min-w-0 border-b border-limestone px-5 py-4 lg:border-b-0 lg:border-r lg:px-6">
          <label
            htmlFor="hero-check-out"
            className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-slateink"
          >
            <CalendarDays className="h-3.5 w-3.5 shrink-0 text-teal" strokeWidth={1.8} aria-hidden="true" />
            Check-out
          </label>
          <input
            id="hero-check-out"
            type="date"
            min={checkIn ? addDaysISO(checkIn, 1) : addDaysISO(today, 1)}
            value={checkOut}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? 'hero-search-error' : undefined}
            onChange={(e) => {
              setCheckOut(e.target.value);
              setError(null);
            }}
            className="w-full min-w-0 rounded-lg border-0 bg-transparent p-0 text-sm font-semibold text-ocean tabular-nums focus:outline-none focus:ring-2 focus:ring-teal/25"
          />
        </div>

        <div className="min-w-0 border-b border-limestone px-5 py-4 sm:border-b-0 sm:border-r lg:px-6">
          <label
            htmlFor="hero-guests"
            className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-slateink"
          >
            <Users className="h-3.5 w-3.5 shrink-0 text-teal" strokeWidth={1.8} aria-hidden="true" />
            Guests
          </label>
          <select
            id="hero-guests"
            value={guests}
            onChange={(e) => setGuests(Number(e.target.value))}
            className="w-full min-w-0 rounded-lg border-0 bg-transparent p-0 text-sm font-semibold text-ocean tabular-nums focus:outline-none focus:ring-2 focus:ring-teal/25"
          >
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <option key={n} value={n}>
                {n} {n === 1 ? 'Guest' : 'Guests'}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center p-3 lg:p-2.5">
          <button
            type="submit"
            className="inline-flex h-full min-h-[50px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-[14px] bg-ocean px-7 py-3.5 text-sm font-semibold text-white transition-all duration-200 hover:bg-teal lg:w-auto lg:px-8"
          >
            Check Availability
            <ArrowRight className="h-4 w-4 shrink-0" strokeWidth={1.8} aria-hidden="true" />
          </button>
        </div>
      </div>

      {error && (
        <p
          id="hero-search-error"
          role="alert"
          className="border-t border-cancelled-ink/15 bg-cancelled-bg px-5 py-2.5 text-xs font-medium text-cancelled-ink"
        >
          {error}
        </p>
      )}
    </form>
  );
}
