import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, CalendarDays, Users } from 'lucide-react';
import { addDaysISO, todayISO } from '../lib/dates';

interface SearchBarProps {
  initialCheckIn?: string;
  initialCheckOut?: string;
  initialGuests?: number;
  className?: string;
}

/**
 * Architectural horizontal availability strip anchored to the lower hero edge.
 * Uses crisp hairline limestone dividers instead of bulky pill card chrome.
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
      className={`relative z-20 border-t border-limestone bg-porcelain ${className}`}
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_0.75fr_auto]">
        <div className="min-w-0 border-b border-limestone px-4 py-3.5 sm:border-r sm:px-5 lg:border-b-0 lg:px-6">
          <label
            htmlFor="hero-check-in"
            className="editorial-label mb-1 flex items-center gap-1.5"
          >
            <CalendarDays className="h-3.5 w-3.5 shrink-0 text-terracotta" strokeWidth={1.5} />
            Check-In
          </label>
          <input
            id="hero-check-in"
            type="date"
            min={today}
            value={checkIn}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? 'hero-search-error' : undefined}
            onChange={(e) => handleCheckInChange(e.target.value)}
            className="w-full min-w-0 border-0 bg-transparent p-0 text-sm font-medium text-ocean tabular-nums focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta"
          />
        </div>

        <div className="min-w-0 border-b border-limestone px-4 py-3.5 sm:px-5 lg:border-b-0 lg:border-r lg:px-6">
          <label
            htmlFor="hero-check-out"
            className="editorial-label mb-1 flex items-center gap-1.5"
          >
            <CalendarDays className="h-3.5 w-3.5 shrink-0 text-terracotta" strokeWidth={1.5} aria-hidden="true" />
            Check-Out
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
            className="w-full min-w-0 border-0 bg-transparent p-0 text-sm font-medium text-ocean tabular-nums focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta"
          />
        </div>

        <div className="min-w-0 border-b border-limestone px-4 py-3.5 sm:border-b-0 sm:border-r sm:px-5 lg:px-6">
          <label
            htmlFor="hero-guests"
            className="editorial-label mb-1 flex items-center gap-1.5"
          >
            <Users className="h-3.5 w-3.5 shrink-0 text-terracotta" strokeWidth={1.5} aria-hidden="true" />
            Guests
          </label>
          <select
            id="hero-guests"
            value={guests}
            onChange={(e) => setGuests(Number(e.target.value))}
            className="w-full min-w-0 border-0 bg-transparent p-0 text-sm font-medium text-ocean tabular-nums focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta"
          >
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <option key={n} value={n}>
                {n} {n === 1 ? 'Guest' : 'Guests'}
              </option>
            ))}
          </select>
        </div>

        <button
          type="submit"
          className="inline-flex min-h-[56px] items-center justify-center gap-2.5 whitespace-nowrap bg-ocean px-6 py-3.5 text-[11px] font-medium uppercase tracking-[0.18em] text-porcelain transition-colors duration-300 hover:bg-terracotta lg:px-9"
        >
          Check Availability
          <ArrowRight className="h-4 w-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
        </button>
      </div>

      {error && (
        <p
          id="hero-search-error"
          role="alert"
          className="border-t border-cancelled-ink/20 bg-cancelled-bg px-5 py-2 text-xs font-medium text-cancelled-ink"
        >
          {error}
        </p>
      )}
    </form>
  );
}
