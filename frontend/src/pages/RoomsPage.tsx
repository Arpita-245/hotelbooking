import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { CalendarDays } from 'lucide-react';
import { EmptyState } from '../components/EmptyState';
import { ErrorBanner } from '../components/ErrorBanner';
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

function SpreadSkeleton() {
  return (
    <div role="status" aria-label="Loading residences" className="divide-y divide-limestone">
      {[0, 1, 2].map((idx) => (
        <div
          key={idx}
          className="grid grid-cols-1 gap-8 py-12 lg:grid-cols-12 lg:items-center lg:gap-12"
        >
          <div className="aspect-[16/10] animate-pulse bg-sand lg:col-span-7" />
          <div className="space-y-4 lg:col-span-5">
            <div className="h-3 w-24 animate-pulse bg-sand" />
            <div className="h-10 w-3/4 animate-pulse bg-sand" />
            <div className="h-4 w-full animate-pulse bg-sand/70" />
            <div className="h-4 w-5/6 animate-pulse bg-sand/70" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function RoomsPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const urlValues: FilterValues = useMemo(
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

  // Buffer text & price inputs locally so rapid keystrokes never drop characters
  const [draftSearch, setDraftSearch] = useState(urlValues.search);
  const [draftMinPrice, setDraftMinPrice] = useState(urlValues.minPrice);
  const [draftMaxPrice, setDraftMaxPrice] = useState(urlValues.maxPrice);

  const lastCommittedRef = useRef({
    search: urlValues.search,
    minPrice: urlValues.minPrice,
    maxPrice: urlValues.maxPrice,
  });

  // Sync drafts only when URL changes externally (reset, back/forward, direct link)
  useEffect(() => {
    if (urlValues.search !== lastCommittedRef.current.search) {
      setDraftSearch(urlValues.search);
      lastCommittedRef.current.search = urlValues.search;
    }
    if (urlValues.minPrice !== lastCommittedRef.current.minPrice) {
      setDraftMinPrice(urlValues.minPrice);
      lastCommittedRef.current.minPrice = urlValues.minPrice;
    }
    if (urlValues.maxPrice !== lastCommittedRef.current.maxPrice) {
      setDraftMaxPrice(urlValues.maxPrice);
      lastCommittedRef.current.maxPrice = urlValues.maxPrice;
    }
  }, [urlValues.search, urlValues.minPrice, urlValues.maxPrice]);

  // Debounce-commit buffered inputs to URL using functional update (no sibling overwrite)
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const nextSearch = draftSearch;
      const nextMin = draftMinPrice;
      const nextMax = draftMaxPrice;
      if (
        nextSearch === lastCommittedRef.current.search &&
        nextMin === lastCommittedRef.current.minPrice &&
        nextMax === lastCommittedRef.current.maxPrice
      ) {
        return;
      }
      lastCommittedRef.current = {
        search: nextSearch,
        minPrice: nextMin,
        maxPrice: nextMax,
      };
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (nextSearch) next.set('search', nextSearch);
          else next.delete('search');
          if (nextMin) next.set('minPrice', nextMin);
          else next.delete('minPrice');
          if (nextMax) next.set('maxPrice', nextMax);
          else next.delete('maxPrice');
          return next;
        },
        { replace: true },
      );
    }, 300);
    return () => window.clearTimeout(timer);
  }, [draftSearch, draftMinPrice, draftMaxPrice, setSearchParams]);

  const values: FilterValues = useMemo(
    () => ({
      ...urlValues,
      search: draftSearch,
      minPrice: draftMinPrice,
      maxPrice: draftMaxPrice,
    }),
    [urlValues, draftSearch, draftMinPrice, draftMaxPrice],
  );

  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const updateFilters = useCallback(
    (patch: Partial<FilterValues>) => {
      if (patch.search !== undefined) setDraftSearch(patch.search);
      if (patch.minPrice !== undefined) setDraftMinPrice(patch.minPrice);
      if (patch.maxPrice !== undefined) setDraftMaxPrice(patch.maxPrice);

      const immediateKeys: Array<keyof FilterValues> = [
        'roomType',
        'guests',
        'checkIn',
        'checkOut',
      ];
      const hasImmediate = immediateKeys.some((k) => patch[k] !== undefined);
      if (!hasImmediate) return;

      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          for (const key of immediateKeys) {
            const val = patch[key];
            if (val !== undefined) {
              if (val) next.set(key, val);
              else next.delete(key);
            }
          }
          return next;
        },
        { replace: true },
      );
    },
    [setSearchParams],
  );

  const handleReset = useCallback(() => {
    setDraftSearch('');
    setDraftMinPrice('');
    setDraftMaxPrice('');
    lastCommittedRef.current = { search: '', minPrice: '', maxPrice: '' };
    setSearchParams({}, { replace: true });
  }, [setSearchParams]);

  const hasValidDatePair =
    isValidISODate(urlValues.checkIn) &&
    isValidISODate(urlValues.checkOut) &&
    urlValues.checkOut > urlValues.checkIn;

  const hasIncompleteDatePair =
    Boolean(urlValues.checkIn) !== Boolean(urlValues.checkOut);

  const hasInvertedDatePair =
    isValidISODate(urlValues.checkIn) &&
    isValidISODate(urlValues.checkOut) &&
    urlValues.checkOut <= urlValues.checkIn;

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
          roomType: urlValues.roomType || undefined,
          minPrice: urlValues.minPrice || undefined,
          maxPrice: urlValues.maxPrice || undefined,
          guests: urlValues.guests || undefined,
          search: urlValues.search || undefined,
          checkIn: hasValidDatePair ? urlValues.checkIn : undefined,
          checkOut: hasValidDatePair ? urlValues.checkOut : undefined,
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
    urlValues.roomType,
    urlValues.minPrice,
    urlValues.maxPrice,
    urlValues.guests,
    urlValues.checkIn,
    urlValues.checkOut,
    urlValues.search,
    hasValidDatePair,
    hasIncompleteDatePair,
    hasInvertedDatePair,
    reloadKey,
  ]);

  const filterKey = `${urlValues.roomType}|${urlValues.guests}|${urlValues.minPrice}|${urlValues.maxPrice}|${urlValues.checkIn}|${urlValues.checkOut}|${urlValues.search}`;

  return (
    <div className="py-12 lg:py-20">
      <div className="editorial-container">
        <header className="grid grid-cols-1 gap-6 pb-10 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-7">
            <p className="editorial-eyebrow">Residence Index</p>
            <h1 className="mt-3 font-serif text-5xl leading-[1.02] text-ocean sm:text-6xl lg:text-[68px]">
              Rooms &amp; Suites
            </h1>
          </div>
          <p className="max-w-md text-sm leading-[1.85] text-slateink lg:col-span-5 lg:justify-self-end">
            Filter by room category, nightly rate, guest capacity, or live stay dates. Each
            residence opens to natural daylight and quiet coastal proportion.
          </p>
        </header>

        <RoomFilters
          values={values}
          onChange={updateFilters}
          onReset={handleReset}
          resultCount={loading || hasIncompleteDatePair || hasInvertedDatePair ? undefined : rooms.length}
        />

        {(hasIncompleteDatePair || hasInvertedDatePair) && (
          <div
            role="status"
            className="mt-6 flex items-center gap-2.5 border border-terracotta/40 bg-terracotta-soft px-4 py-3 text-xs text-bark"
          >
            <CalendarDays className="h-4 w-4 shrink-0 text-terracotta" />
            {hasInvertedDatePair
              ? 'Check-out date must be after check-in date to check live availability.'
              : 'Select both check-in and check-out dates to check live availability.'}
          </div>
        )}

        <div className="mt-7 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs uppercase tracking-[0.16em] text-slateink tabular-nums">
            {loading
              ? 'Updating availability...'
              : hasIncompleteDatePair || hasInvertedDatePair
                ? 'Awaiting valid date range'
                : `Showing ${pluralize(rooms.length, 'residence')}`}
            {hasValidDatePair && !loading && (
              <span className="ml-2 text-ocean">
                for {formatDateRange(values.checkIn, values.checkOut)}
              </span>
            )}
          </p>
        </div>

        <div className="mt-2">
          {loading ? (
            <SpreadSkeleton />
          ) : hasIncompleteDatePair || hasInvertedDatePair ? (
            <div className="py-8">
              <EmptyState
                title={
                  hasInvertedDatePair
                    ? 'Please adjust your stay dates'
                    : 'Complete your stay dates'
                }
                description={
                  hasInvertedDatePair
                    ? 'Your check-out date must be at least one night after check-in to inspect live availability.'
                    : 'Choose both check-in and check-out dates above, or clear dates to view all residences.'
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
            </div>
          ) : error ? (
            <div className="py-8">
              <ErrorBanner
                title="Could not load rooms"
                message={error}
                onRetry={() => setReloadKey((k) => k + 1)}
              />
            </div>
          ) : rooms.length === 0 ? (
            <div className="py-8">
              <EmptyState
                title="No matching residences"
                description="Widen your price range, adjust guest capacity, or choose alternative dates."
                action={
                  <button type="button" onClick={handleReset} className="btn-secondary">
                    Clear all filters
                  </button>
                }
              />
            </div>
          ) : (
            <AnimatePresence mode="wait">
              <motion.div
                key={filterKey}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              >
                {rooms.map((room, idx) => (
                  <RoomCard
                    key={room.id}
                    room={room}
                    index={idx}
                    variant="spread"
                    reverse={idx % 2 === 1}
                    checkIn={hasValidDatePair ? values.checkIn : undefined}
                    checkOut={hasValidDatePair ? values.checkOut : undefined}
                    guests={values.guests || undefined}
                  />
                ))}
              </motion.div>
            </AnimatePresence>
          )}
        </div>
      </div>
    </div>
  );
}
