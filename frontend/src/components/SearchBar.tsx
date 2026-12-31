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
      setError('Please select both check-in and check-out dates.');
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
      className={`rounded-sm border border-stoneborder bg-alabaster/95 p-4 shadow-floating backdrop-blur-md sm:p-5 ${className}`}
    >
      <div className="grid grid-cols-1 gap-4 md:grid-cols-[1fr_1fr_0.75fr_auto] md:items-end">
        <div>
          <label htmlFor="hero-check-in" className="editorial-label flex items-center gap-1.5">
            <CalendarDays className="h-3.5 w-3.5 text-brass" />
            Check-In
          </label>
          <input
            id="hero-check-in"
            type="date"
            min={today}
            value={checkIn}
            onChange={(e) => handleCheckInChange(e.target.value)}
            className="editorial-input tabular-nums"
          />
        </div>

        <div>
          <label htmlFor="hero-check-out" className="editorial-label flex items-center gap-1.5">
            <CalendarDays className="h-3.5 w-3.5 text-brass" />
            Check-Out
          </label>
          <input
            id="hero-check-out"
            type="date"
            min={checkIn ? addDaysISO(checkIn, 1) : addDaysISO(today, 1)}
            value={checkOut}
            onChange={(e) => {
              setCheckOut(e.target.value);
              setError(null);
            }}
            className="editorial-input tabular-nums"
          />
        </div>

        <div>
          <label htmlFor="hero-guests" className="editorial-label flex items-center gap-1.5">
            <Users className="h-3.5 w-3.5 text-brass" />
            Guests
          </label>
          <select
            id="hero-guests"
            value={guests}
            onChange={(e) => setGuests(Number(e.target.value))}
            className="editorial-input tabular-nums"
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
          className="btn-primary h-[42px] whitespace-nowrap px-7"
        >
          Check Availability
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>

      {error && (
        <p role="alert" className="mt-3 text-xs font-medium text-cancelled-ink">
          {error}
        </p>
      )}
    </form>
  );
}
