import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CalendarDays } from 'lucide-react';
import { EmptyState } from '../components/EmptyState';
import { ErrorBanner } from '../components/ErrorBanner';
import { RoomGridSkeleton } from '../components/LoadingSkeleton';
import { RoomCard } from '../components/RoomCard';
import { RoomFilters, type FilterValues } from '../components/RoomFilters';
import { api, ApiClientError } from '../lib/api';
import { formatDateRange, isValidISODate } from '../lib/dates';
import { pluralize, ROOM_TYPES } from '../lib/format';
import type { Room, RoomType } from '../types/api';

function parseRoomType(raw: string | null): RoomType | '' {
  if (!raw) return '';
  return ROOM_TYPES.includes(raw as RoomType) ? (raw as RoomType) : '';
}

export function RoomsPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const values: FilterValues = useMemo(
    () => ({
      roomType: parseRoomType(searchParams.get('roomType')),
      minPrice: searchParams.get('minPrice') ?? '',
      maxPrice: searchParams.get('maxPrice') ?? '',
      guests: searchParams.get('guests') ?? '',
      search: searchParams.get('search') ?? '',
      checkIn: searchParams.get('checkIn') ?? '',
      checkOut: searchParams.get('checkOut') ?? '',
    }),
    [searchParams],
  );

  // Debounce keyword typing to prevent firing a request on every keystroke
  const [debouncedSearch, setDebouncedSearch] = useState(values.search);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(values.search), 280);
    return () => window.clearTimeout(timer);
  }, [values.search]);

  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const updateFilters = useCallback(
    (patch: Partial<FilterValues>) => {
      const next = new URLSearchParams(searchParams);
      const merged: FilterValues = { ...values, ...patch };
      const entries: Array<[keyof FilterValues, string]> = [
        ['roomType', merged.roomType],
        ['minPrice', merged.minPrice],
        ['maxPrice', merged.maxPrice],
        ['guests', merged.guests],
        ['search', merged.search],
        ['checkIn', merged.checkIn],
        ['checkOut', merged.checkOut],
      ];
      for (const [k, v] of entries) {
        if (v) next.set(k, v);
        else next.delete(k);
      }
      setSearchParams(next, { replace: true });
    },
    [searchParams, setSearchParams, values],
  );

  const handleReset = useCallback(() => {
    setSearchParams({}, { replace: true });
  }, [setSearchParams]);

  const hasValidDatePair =
    isValidISODate(values.checkIn) &&
    isValidISODate(values.checkOut) &&
    values.checkOut > values.checkIn;

  const hasIncompleteDatePair =
    Boolean(values.checkIn) !== Boolean(values.checkOut);

  const hasInvertedDatePair =
    isValidISODate(values.checkIn) &&
    isValidISODate(values.checkOut) &&
    values.checkOut <= values.checkIn;

  useEffect(() => {
    if (hasIncompleteDatePair || hasInvertedDatePair) {
      setLoading(false);
      setError(null);
      setRooms([]);
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    setError(null);

    api
      .getRooms(
        {
          roomType: values.roomType || undefined,
          minPrice: values.minPrice || undefined,
          maxPrice: values.maxPrice || undefined,
          guests: values.guests || undefined,
          search: debouncedSearch || undefined,
          checkIn: hasValidDatePair ? values.checkIn : undefined,
          checkOut: hasValidDatePair ? values.checkOut : undefined,
        },
        controller.signal,
      )
      .then((res) => {
        setRooms(res.data);
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError(
          err instanceof ApiClientError
            ? err.message
            : 'Unable to load available rooms. Please try again.',
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [
    values.roomType,
    values.minPrice,
    values.maxPrice,
    values.guests,
    values.checkIn,
    values.checkOut,
    debouncedSearch,
    hasValidDatePair,
    hasIncompleteDatePair,
    hasInvertedDatePair,
    reloadKey,
  ]);

  return (
    <div className="py-12 lg:py-16">
      <div className="editorial-container">
        {/* Header */}
        <header className="max-w-2xl">
          <p className="editorial-eyebrow">Accommodations</p>
          <h1 className="mt-2.5 font-serif text-4xl text-espresso sm:text-5xl">
            Rooms &amp; Suites
          </h1>
          <p className="mt-3.5 text-sm leading-relaxed text-mutedstone sm:text-base">
            Filter by category, nightly rate, guest capacity, or live stay dates to discover
            your residence at Aurelia Grand.
          </p>
        </header>

        {/* Filters */}
        <div className="mt-9">
          <RoomFilters
            values={values}
            onChange={updateFilters}
            onReset={handleReset}
            resultCount={loading ? undefined : rooms.length}
          />
        </div>

        {/* Incomplete or Inverted Date Hint */}
        {(hasIncompleteDatePair || hasInvertedDatePair) && (
          <div
            role="status"
            className="mt-5 flex items-center gap-2.5 rounded-sm border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-950"
          >
            <CalendarDays className="h-4 w-4 shrink-0 text-amber-700" />
            {hasInvertedDatePair
              ? 'Check-out date must be after check-in date to check live availability.'
              : 'Select both check-in and check-out dates to check live availability.'}
          </div>
        )}

        {/* Result Summary Line */}
        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-b border-stoneborder pb-4">
          <p className="text-sm text-mutedstone tabular-nums">
            {loading
              ? 'Searching accommodations…'
              : `Showing ${pluralize(rooms.length, 'accommodation')}`}
            {hasValidDatePair && !loading && (
              <span>
                {' '}
                available for{' '}
                <strong className="font-medium text-espresso">
                  {formatDateRange(values.checkIn, values.checkOut)}
                </strong>
              </span>
            )}
          </p>
        </div>

        {/* Results */}
        <div className="mt-8">
          {loading ? (
            <RoomGridSkeleton count={6} />
          ) : hasIncompleteDatePair || hasInvertedDatePair ? (
            <EmptyState
              title={
                hasInvertedDatePair
                  ? 'Please adjust your stay dates'
                  : 'Complete your stay dates'
              }
              description={
                hasInvertedDatePair
                  ? 'Your check-out date must be at least one night after your check-in date to view live availability.'
                  : 'Choose both a check-in and check-out date above, or clear dates to browse the full collection.'
              }
              action={
                <button
                  type="button"
                  onClick={() => updateFilters({ checkIn: '', checkOut: '' })}
                  className="btn-secondary"
                >
                  Clear dates
                </button>
              }
            />
          ) : error ? (
            <ErrorBanner
              title="Could not load rooms"
              message={error}
              onRetry={() => setReloadKey((k) => k + 1)}
            />
          ) : rooms.length === 0 ? (
            <EmptyState
              title="No matching rooms available"
              description="Try widening your price range, adjusting your guest count, or selecting alternative check-in and check-out dates."
              action={
                <button type="button" onClick={handleReset} className="btn-secondary">
                  Clear all filters
                </button>
              }
            />
          ) : (
            <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3">
              {rooms.map((room) => (
                <RoomCard
                  key={room.id}
                  room={room}
                  checkIn={hasValidDatePair ? values.checkIn : undefined}
                  checkOut={hasValidDatePair ? values.checkOut : undefined}
                  guests={values.guests || undefined}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
