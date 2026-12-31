import { useState } from 'react';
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
  const [mobileOpen, setMobileOpen] = useState(false);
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

  const handleCheckIn = (val: string) => {
    const patch: Partial<FilterValues> = { checkIn: val };
    if (val && values.checkOut && values.checkOut <= val) {
      patch.checkOut = addDaysISO(val, 1);
    } else if (!val) {
      patch.checkOut = '';
    }
    onChange(patch);
  };

  return (
    <section
      aria-label="Filter rooms and check availability"
      className="rounded-sm border border-stoneborder bg-white p-5 sm:p-6"
    >
      {/* Mobile Header Toggle */}
      <div className="flex items-center justify-between gap-4 lg:hidden">
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-expanded={mobileOpen}
          className="inline-flex items-center gap-2 text-xs font-medium uppercase tracking-[0.16em] text-espresso"
        >
          {mobileOpen ? <X className="h-4 w-4" /> : <SlidersHorizontal className="h-4 w-4 text-brass" />}
          Filters &amp; Dates
          {activeFilterCount > 0 && (
            <span className="rounded-full bg-espresso px-2 py-0.5 text-[10px] text-alabaster tabular-nums">
              {activeFilterCount}
            </span>
          )}
        </button>
        {resultCount !== undefined && (
          <span className="text-xs text-mutedstone tabular-nums">
            {resultCount} {resultCount === 1 ? 'room' : 'rooms'}
          </span>
        )}
      </div>

      {/* Filter Fields */}
      <div className={`${mobileOpen ? 'mt-5 block' : 'hidden'} lg:block`}>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-6">
          <div className="sm:col-span-2">
            <label htmlFor="filter-search" className="editorial-label">
              Keyword
            </label>
            <div className="relative">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-500"
              />
              <input
                id="filter-search"
                type="search"
                value={values.search}
                onChange={(e) => onChange({ search: e.target.value })}
                placeholder="Terrace, courtyard, suite…"
                className="editorial-input pl-9"
              />
            </div>
          </div>

          <div>
            <label htmlFor="filter-check-in" className="editorial-label">
              Check-In
            </label>
            <input
              id="filter-check-in"
              type="date"
              min={today}
              value={values.checkIn}
              onChange={(e) => handleCheckIn(e.target.value)}
              className="editorial-input tabular-nums"
            />
          </div>

          <div>
            <label htmlFor="filter-check-out" className="editorial-label">
              Check-Out
            </label>
            <input
              id="filter-check-out"
              type="date"
              min={values.checkIn ? addDaysISO(values.checkIn, 1) : addDaysISO(today, 1)}
              value={values.checkOut}
              disabled={!values.checkIn && !values.checkOut}
              onChange={(e) => onChange({ checkOut: e.target.value })}
              className="editorial-input tabular-nums disabled:bg-stone-100 disabled:text-stone-500"
            />
          </div>

          <div>
            <label htmlFor="filter-guests" className="editorial-label">
              Guests
            </label>
            <select
              id="filter-guests"
              value={values.guests}
              onChange={(e) => onChange({ guests: e.target.value })}
              className="editorial-input tabular-nums"
            >
              <option value="">Any</option>
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <option key={n} value={String(n)}>
                  {n}+ {n === 1 ? 'Guest' : 'Guests'}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="filter-min-price" className="editorial-label">
                Min $
              </label>
              <input
                id="filter-min-price"
                type="number"
                min="0"
                step="10"
                placeholder="0"
                value={values.minPrice}
                onChange={(e) => onChange({ minPrice: e.target.value })}
                className="editorial-input px-2.5 tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="filter-max-price" className="editorial-label">
                Max $
              </label>
              <input
                id="filter-max-price"
                type="number"
                min="0"
                step="10"
                placeholder="Any"
                value={values.maxPrice}
                onChange={(e) => onChange({ maxPrice: e.target.value })}
                className="editorial-input px-2.5 tabular-nums"
              />
            </div>
          </div>
        </div>

        {/* Category Pills + Reset */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-stoneborder pt-4">
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Room category">
            <button
              type="button"
              onClick={() => onChange({ roomType: '' })}
              className={`rounded-sm border px-3.5 py-1.5 text-[11px] font-medium uppercase tracking-[0.14em] transition-colors ${
                values.roomType === ''
                  ? 'border-espresso bg-espresso text-alabaster'
                  : 'border-stoneborder bg-alabaster text-mutedstone hover:border-espresso/40 hover:text-espresso'
              }`}
            >
              All Types
            </button>
            {ROOM_TYPES.map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => onChange({ roomType: type })}
                className={`rounded-sm border px-3.5 py-1.5 text-[11px] font-medium uppercase tracking-[0.14em] transition-colors ${
                  values.roomType === type
                    ? 'border-espresso bg-espresso text-alabaster'
                    : 'border-stoneborder bg-alabaster text-mutedstone hover:border-espresso/40 hover:text-espresso'
                }`}
              >
                {type}
              </button>
            ))}
          </div>

          {activeFilterCount > 0 && (
            <button
              type="button"
              onClick={onReset}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-brass-text transition-colors hover:text-espresso"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset filters
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
