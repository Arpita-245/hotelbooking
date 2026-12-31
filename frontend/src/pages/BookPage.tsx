import { useEffect, useState } from 'react';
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

  const initialRoomId = Number(searchParams.get('roomId') ?? '') || undefined;
  const initialCheckIn = searchParams.get('checkIn') ?? undefined;
  const initialCheckOut = searchParams.get('checkOut') ?? undefined;
  const initialGuests = Number(searchParams.get('guests') ?? '') || undefined;

  const fetchRooms = () => {
    setLoading(true);
    setError(null);
    api
      .getRooms()
      .then((res) => setRooms(res.data))
      .catch((err) => {
        setError(
          err instanceof ApiClientError
            ? err.message
            : 'Unable to load available rooms right now.',
        );
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchRooms();
  }, []);

  const handleSuccess = (booking: Booking) => {
    navigate(`/confirmation/${encodeURIComponent(booking.referenceCode)}`, {
      state: { booking },
      replace: true,
    });
  };

  if (loading) {
    return <PageLoader label="Preparing reservation form…" />;
  }

  return (
    <div className="py-10 lg:py-16">
      <div className="editorial-container">
        <Link
          to="/rooms"
          className="inline-flex items-center gap-2 text-xs font-medium uppercase tracking-[0.16em] text-mutedstone transition-colors hover:text-espresso"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Rooms
        </Link>

        <header className="mt-5 max-w-2xl">
          <p className="editorial-eyebrow">Direct Reservation</p>
          <h1 className="mt-2 font-serif text-4xl text-espresso sm:text-5xl">
            Complete Your Stay
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-mutedstone sm:text-base">
            Every booking receives a unique confirmation code and server-verified pricing
            protected against overlapping dates.
          </p>
        </header>

        <div className="mt-10">
          {error ? (
            <ErrorBanner
              title="Reservation form unavailable"
              message={error}
              onRetry={fetchRooms}
            />
          ) : rooms.length === 0 ? (
            <EmptyState
              title="No rooms currently open"
              description="All accommodations are temporarily paused for new reservations. Please check back shortly."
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
    </div>
  );
}
