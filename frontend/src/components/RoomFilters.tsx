import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { RotateCcw, Search, SlidersHorizontal, X } from 'lucide-react';
import { addDaysISO, todayISO } from '../lib/dates';
import { ROOM_TYPES } from '../lib/format';
import type { RoomType } from '../types/api';

export interface FilterValues {
  roomType: RoomType | '';
  minPrice: string;
  maxPrice: string;
  guests: string;
  search: string;
  checkIn: string;
  checkOut: string;
}

interface RoomFiltersProps {
  values: FilterValues;
  onChange: (next: Partial<FilterValues>) => void;
  onReset: () => void;
  resultCount?: number;
}

export function RoomFilters({ values, onChange, onReset, resultCount }: RoomFiltersProps) {
  const [panelOpen, setPanelOpen] = useState(
    Boolean(
      values.checkIn ||
        values.checkOut ||
        values.guests ||
        values.minPrice ||
        values.maxPrice ||
        values.search,
    ),
  );
  const today = todayISO();

  const activeFilterCount = [
    values.roomType,
    values.minPrice,
    values.maxPrice,
    values.guests,
    values.search.trim(),
    values.checkIn,
    values.checkOut,
  ].filter(Boolean).length;

  const secondaryFilterCount = [
    values.minPrice,
    values.maxPrice,
    values.guests,
    values.search.trim(),
    values.checkIn,
    values.checkOut,
  ].filter(Boolean).length;

  const handleCheckIn = (val: string) => {
    const patch: Partial<FilterValues> = { checkIn: val };
    if (val && values.checkOut && values.checkOut <= val) {
      patch.checkOut = addDaysISO(val, 1);
    } else if (!val) {
      patch.checkOut = '';
    }
    onChange(patch);
  };

  const categories: Array<{ label: string; value: RoomType | '' }> = [
    { label: 'All Rooms', value: '' },
    ...ROOM_TYPES.map((type) => ({ label: type, value: type })),
  ];

  return (
    <section
      aria-label="Filter rooms and check availability"
      className="rounded-[20px] border border-limestone bg-chalk p-4 shadow-card sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="flex flex-wrap items-center gap-1.5 sm:gap-2"
          role="group"
          aria-label="Filter by room category"
        >
          {categories.map((cat) => {
            const active = values.roomType === cat.value;
            return (
              <button
                key={cat.label}
                type="button"
                aria-pressed={active}
                onClick={() => onChange({ roomType: cat.value })}
                className={`relative shrink-0 rounded-full px-4 py-2 text-xs font-semibold transition-colors ${
                  active ? 'text-white' : 'text-slateink hover:bg-mist hover:text-ocean'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="room-type-filter"
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                    className="absolute inset-0 rounded-full bg-ocean"
                  />
                )}
                <span className="relative z-10">{cat.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-3">
          {resultCount !== undefined && (
            <span className="hidden text-xs font-medium text-slateink tabular-nums sm:inline">
              {resultCount} {resultCount === 1 ? 'room' : 'rooms'}
            </span>
          )}
          <button
            type="button"
            onClick={() => setPanelOpen((prev) => !prev)}
            aria-expanded={panelOpen}
            className="inline-flex items-center gap-2 rounded-xl border border-limestone bg-porcelain px-3.5 py-2 text-xs font-semibold text-ocean transition-colors hover:border-teal hover:bg-teal-soft"
          >
            {panelOpen ? (
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <SlidersHorizontal className="h-3.5 w-3.5 text-teal" aria-hidden="true" />
            )}
            Dates &amp; Filters
            {secondaryFilterCount > 0 && (
              <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-teal px-1.5 text-[11px] text-white tabular-nums">
                {secondaryFilterCount}
              </span>
            )}
          </button>
          {activeFilterCount > 0 && (
            <button
              type="button"
              onClick={onReset}
              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-semibold text-teal-text transition-colors hover:bg-teal-soft"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Reset
            </button>
          )}
        </div>
      </div>

      <AnimatePresence initial={false}>
        {panelOpen && (
          <motion.div
            key="filter-drawer"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
            onAnimationComplete={() => ScrollTrigger.refresh()}
            className="overflow-hidden"
          >
            <div className="mt-4 grid grid-cols-1 gap-4 border-t border-limestone pt-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-[1.5fr_1fr_1fr_0.85fr_1.15fr]">
              <div className="min-w-0 sm:col-span-2 lg:col-span-1">
                <label htmlFor="filter-search" className="editorial-label">
                  Search
                </label>
                <div className="relative">
                  <Search
                    aria-hidden="true"
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slateink"
                    strokeWidth={1.7}
                  />
                  <input
                    id="filter-search"
                    type="search"
                    value={values.search}
                    onChange={(e) => onChange({ search: e.target.value })}
                    placeholder="Terrace, courtyard, suite..."
                    className="editorial-input-underline pl-10"
                  />
                </div>
              </div>

              <div className="min-w-0">
                <label htmlFor="filter-check-in" className="editorial-label">
                  Check-in
                </label>
                <input
                  id="filter-check-in"
                  type="date"
                  min={today}
                  value={values.checkIn}
                  onChange={(e) => handleCheckIn(e.target.value)}
                  className="editorial-input-underline tabular-nums"
                />
              </div>

              <div className="min-w-0">
                <label htmlFor="filter-check-out" className="editorial-label">
                  Check-out
                </label>
                <input
                  id="filter-check-out"
                  type="date"
                  min={values.checkIn ? addDaysISO(values.checkIn, 1) : addDaysISO(today, 1)}
                  value={values.checkOut}
                  disabled={!values.checkIn && !values.checkOut}
                  onChange={(e) => onChange({ checkOut: e.target.value })}
                  className="editorial-input-underline tabular-nums disabled:opacity-45"
                />
              </div>

              <div className="min-w-0">
                <label htmlFor="filter-guests" className="editorial-label">
                  Guests
                </label>
                <select
                  id="filter-guests"
                  value={values.guests}
                  onChange={(e) => onChange({ guests: e.target.value })}
                  className="editorial-input-underline tabular-nums"
                >
                  <option value="">Any</option>
                  {[1, 2, 3, 4, 5, 6].map((n) => (
                    <option key={n} value={String(n)}>
                      {n}+ {n === 1 ? 'guest' : 'guests'}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid min-w-0 grid-cols-2 gap-3">
                <div className="min-w-0">
                  <label htmlFor="filter-min-price" className="editorial-label">
                    Min ($)
                  </label>
                  <input
                    id="filter-min-price"
                    type="number"
                    min="0"
                    step="1"
                    placeholder="0"
                    value={values.minPrice}
                    onChange={(e) => onChange({ minPrice: e.target.value })}
                    className="editorial-input-underline tabular-nums"
                  />
                </div>
                <div className="min-w-0">
                  <label htmlFor="filter-max-price" className="editorial-label">
                    Max ($)
                  </label>
                  <input
                    id="filter-max-price"
                    type="number"
                    min="0"
                    step="1"
                    placeholder="Any"
                    value={values.maxPrice}
                    onChange={(e) => onChange({ maxPrice: e.target.value })}
                    className="editorial-input-underline tabular-nums"
                  />
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
