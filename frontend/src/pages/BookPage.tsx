import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { BookingForm } from '../components/BookingForm';
import { EmptyState } from '../components/EmptyState';
import { ErrorBanner } from '../components/ErrorBanner';
import { PageLoader } from '../components/LoadingSkeleton';
import { api, ApiClientError } from '../lib/api';
import type { Booking, Room } from '../types/api';

export function BookPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const initialRoomId = Number(searchParams.get('roomId') ?? '') || undefined;
  const initialCheckIn = searchParams.get('checkIn') ?? undefined;
  const initialCheckOut = searchParams.get('checkOut') ?? undefined;
  const initialGuests = Number(searchParams.get('guests') ?? '') || undefined;

  const fetchRooms = useCallback(() => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError(null);
    api
      .getRooms({}, controller.signal)
      .then((res) => {
        if (!controller.signal.aborted) setRooms(res.data);
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        if (!controller.signal.aborted) {
          setError(
            err instanceof ApiClientError
              ? err.message
              : 'Unable to load available residences right now.',
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
  }, []);

  useEffect(() => {
    fetchRooms();
    return () => {
      abortRef.current?.abort();
    };
  }, [fetchRooms]);

  const handleSuccess = (booking: Booking) => {
    navigate(`/confirmation/${encodeURIComponent(booking.referenceCode)}`, {
      state: { booking },
      replace: true,
    });
  };

  if (loading) {
    return <PageLoader label="Preparing reservation studio" />;
  }

  return (
    <div className="subpage-shell">
      <div className="editorial-container">
        <Link
          to="/rooms"
          className="inline-flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.16em] text-slateink transition-colors hover:text-ocean"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={1.5} />
          Back to Residences
        </Link>

        <header className="mt-5 max-w-2xl pb-8">
          <p className="editorial-eyebrow">Direct Reservation Studio</p>
          <h1 className="mt-2.5 font-serif text-4xl leading-[1.04] text-ocean sm:text-5xl lg:text-6xl">
            Complete Your Stay
          </h1>
          <p className="mt-3 text-sm leading-[1.8] text-slateink sm:text-base">
            Every booking issues a private reference code and server-verified pricing
            guarded against overlapping dates.
          </p>
        </header>

        {error ? (
          <ErrorBanner
            title="Reservation form unavailable"
            message={error}
            onRetry={fetchRooms}
          />
        ) : rooms.length === 0 ? (
          <EmptyState
            title="No rooms currently open"
            description="All residences are temporarily paused for new reservations. Please check back shortly."
            action={
              <Link to="/" className="btn-secondary">
                Return Home
              </Link>
            }
          />
        ) : (
          <BookingForm
            rooms={rooms}
            initialRoomId={initialRoomId}
            initialCheckIn={initialCheckIn}
            initialCheckOut={initialCheckOut}
            initialGuests={initialGuests}
            onSuccess={handleSuccess}
          />
        )}
      </div>
    </div>
  );
}
