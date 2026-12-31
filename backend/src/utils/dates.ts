const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_DAY = 86_400_000;

export const MAX_STAY_NIGHTS = 30;

export function parseUtcDate(dateStr: string): Date | null {
  const match = ISO_DATE_PATTERN.exec(dateStr);
  if (!match) {
    return null;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const parsed = new Date(Date.UTC(year, month - 1, day));

  if (
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() !== month - 1 ||
    parsed.getUTCDate() !== day
  ) {
    return null;
  }

  return parsed;
}

export function isValidIsoDate(dateStr: string): boolean {
  return parseUtcDate(dateStr) !== null;
}

export function getTodayUtcDateString(now: Date = new Date()): string {
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  const day = String(now.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function diffDaysUtc(checkInDate: string, checkOutDate: string): number {
  const start = parseUtcDate(checkInDate);
  const end = parseUtcDate(checkOutDate);
  if (!start || !end) {
    throw new Error('Invalid date supplied to diffDaysUtc');
  }
  return Math.round((end.getTime() - start.getTime()) / MS_PER_DAY);
}
