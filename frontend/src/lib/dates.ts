import type { BookedRange } from '../types/api';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Returns today's date in UTC YYYY-MM-DD format (matches server validation). */
export function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

/** Strictly checks YYYY-MM-DD format and calendar validity (e.g., rejects 2026-02-31). */
export function isValidISODate(value: string): boolean {
  if (!ISO_DATE_RE.test(value)) return false;
  const parts = value.split('-').map(Number);
  const year = parts[0];
  const month = parts[1];
  const day = parts[2];
  if (!year || !month || !day) return false;
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

function parseUTCDate(iso: string): Date | null {
  if (!isValidISODate(iso)) return null;
  const parts = iso.split('-').map(Number);
  const year = parts[0];
  const month = parts[1];
  const day = parts[2];
  if (!year || !month || !day) return null;
  return new Date(Date.UTC(year, month - 1, day));
}

export function addDaysISO(iso: string, days: number): string {
  const dt = parseUTCDate(iso) ?? new Date();
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

export function diffNights(checkIn: string, checkOut: string): number {
  const start = parseUTCDate(checkIn);
  const end = parseUTCDate(checkOut);
  if (!start || !end) return 0;
  const ms = end.getTime() - start.getTime();
  return Math.round(ms / 86_400_000);
}

export function formatDisplayDate(iso: string): string {
  const dt = parseUTCDate(iso);
  if (!dt) return iso;
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(dt);
}

export function formatShortDate(iso: string): string {
  const dt = parseUTCDate(iso);
  if (!dt) return iso;
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(dt);
}

export function formatDateRange(checkIn: string, checkOut: string): string {
  const start = parseUTCDate(checkIn);
  const end = parseUTCDate(checkOut);
  if (!start || !end) return `${checkIn} – ${checkOut}`;

  const sameYear = start.getUTCFullYear() === end.getUTCFullYear();
  const sameMonth = sameYear && start.getUTCMonth() === end.getUTCMonth();

  if (sameMonth) {
    const month = new Intl.DateTimeFormat('en-US', { month: 'short', timeZone: 'UTC' }).format(start);
    return `${month} ${start.getUTCDate()} – ${end.getUTCDate()}, ${end.getUTCFullYear()}`;
  }
  if (sameYear) {
    const startFmt = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(start);
    const endFmt = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).format(end);
    return `${startFmt} – ${endFmt}`;
  }
  return `${formatShortDate(checkIn)} – ${formatShortDate(checkOut)}`;
}

export function formatTimestamp(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(dt);
}

/** Uses half-open [checkIn, checkOut) logic matching PostgreSQL daterange '[)'. */
export function findOverlappingRange(
  checkIn: string,
  checkOut: string,
  bookedRanges: BookedRange[],
): BookedRange | null {
  if (!isValidISODate(checkIn) || !isValidISODate(checkOut) || checkOut <= checkIn) {
    return null;
  }
  for (const range of bookedRanges) {
    if (checkIn < range.checkOutDate && checkOut > range.checkInDate) {
      return range;
    }
  }
  return null;
}
