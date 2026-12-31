const STORAGE_PREFIX = 'agh_booking_token:';

function normalizeKey(referenceCode: string): string {
  return `${STORAGE_PREFIX}${referenceCode.trim().toUpperCase()}`;
}

export function saveBookingToken(referenceCode: string, token: string): void {
  if (!referenceCode || !token) return;
  try {
    sessionStorage.setItem(normalizeKey(referenceCode), token);
  } catch {
    // Gracefully ignore storage quota/privacy mode failures.
  }
}

export function getBookingToken(referenceCode: string): string | null {
  if (!referenceCode) return null;
  try {
    return sessionStorage.getItem(normalizeKey(referenceCode));
  } catch {
    return null;
  }
}

export function removeBookingToken(referenceCode: string): void {
  if (!referenceCode) return;
  try {
    sessionStorage.removeItem(normalizeKey(referenceCode));
  } catch {
    // Ignore storage failures.
  }
}
