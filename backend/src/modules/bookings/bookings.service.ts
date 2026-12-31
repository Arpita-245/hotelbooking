import { mapBookingRow, type BookingRow } from '../../db/mappers';
import { pool } from '../../db/pool';
import { getPgErrorCode, getPgErrorConstraint } from '../../middleware/errorHandler';
import type { AuthUser, Booking, BookingTokenPayload } from '../../types/api';
import { diffDaysUtc } from '../../utils/dates';
import { HttpError } from '../../utils/httpError';
import { generateReferenceCode } from '../../utils/reference';
import { MAX_PG_INT } from '../../utils/sql';
import { signBookingToken } from '../../utils/tokens';
import * as bookingsRepo from './bookings.repo';
import type {
  CreateBookingInput,
  ListBookingsQuery,
  LookupBookingInput,
} from './bookings.schema';

const MAX_REFERENCE_RETRIES = 5;

type BookingIdentifier =
  | { kind: 'id'; value: number }
  | { kind: 'referenceCode'; value: string };

function parseBookingIdentifier(raw: string): BookingIdentifier {
  const trimmed = raw.trim();
  if (/^\d+$/.test(trimmed)) {
    const id = Number(trimmed);
    if (!Number.isSafeInteger(id) || id <= 0 || id > MAX_PG_INT) {
      throw new HttpError(400, 'VALIDATION_ERROR', 'Booking identifier is invalid.');
    }
    return { kind: 'id', value: id };
  }

  if (/^[A-Za-z0-9-]{4,24}$/.test(trimmed)) {
    return { kind: 'referenceCode', value: trimmed.toUpperCase() };
  }

  throw new HttpError(400, 'VALIDATION_ERROR', 'Booking identifier is invalid.');
}

async function loadBookingByIdentifier(identifier: BookingIdentifier): Promise<BookingRow | null> {
  if (identifier.kind === 'id') {
    return bookingsRepo.findBookingById(identifier.value);
  }
  return bookingsRepo.findBookingByReferenceCode(identifier.value);
}

function assertBookingAccess(
  row: BookingRow,
  user: AuthUser | undefined,
  bookingToken: BookingTokenPayload | undefined,
): void {
  const isAdmin = user?.role === 'admin';
  const isOwner = Boolean(user && row.user_id !== null && Number(row.user_id) === user.id);
  const hasMatchingToken = Boolean(
    bookingToken &&
      bookingToken.bookingId === Number(row.id) &&
      bookingToken.referenceCode.toUpperCase() === row.reference_code.toUpperCase(),
  );

  if (!isAdmin && !isOwner && !hasMatchingToken) {
    throw new HttpError(403, 'FORBIDDEN', 'You do not have permission to access this booking.');
  }
}

export async function createBooking(
  input: CreateBookingInput,
  currentUser: AuthUser | undefined,
): Promise<{ booking: Booking; bookingToken: string }> {
  const nights = diffDaysUtc(input.checkInDate, input.checkOutDate);
  const referenceYear = Number(input.checkInDate.slice(0, 4));
  const client = await pool.connect();
  let released = false;

  try {
    await client.query('BEGIN');

    const room = await bookingsRepo.lockRoomForBooking(client, input.roomId);
    if (!room) {
      throw new HttpError(404, 'NOT_FOUND', 'Selected room was not found.');
    }

    if (!room.is_available) {
      throw new HttpError(
        409,
        'ROOM_UNAVAILABLE',
        'This room is currently unavailable for booking.',
      );
    }

    if (input.guests > Number(room.max_guests)) {
      throw new HttpError(
        400,
        'CAPACITY_EXCEEDED',
        `This room accommodates up to ${room.max_guests} guest(s).`,
        {
          guests: [`Maximum capacity for this room is ${room.max_guests} guest(s).`],
        },
      );
    }

    // Server-side pricing using integer cents to avoid floating-point rounding drift.
    const unitPriceCents = Math.round(Number(room.price_per_night) * 100);
    const pricePerNightSnapshot = unitPriceCents / 100;
    const totalAmount = (unitPriceCents * nights) / 100;

    let inserted: bookingsRepo.InsertedBookingCoreRow | null = null;
    for (let attempt = 0; attempt < MAX_REFERENCE_RETRIES; attempt += 1) {
      const referenceCode = generateReferenceCode(referenceYear);
      await client.query('SAVEPOINT sp_booking_insert');
      try {
        inserted = await bookingsRepo.insertBooking(client, {
          referenceCode,
          roomId: room.id,
          userId: currentUser?.id ?? null,
          customerName: input.customerName,
          customerEmail: input.customerEmail,
          checkInDate: input.checkInDate,
          checkOutDate: input.checkOutDate,
          guests: input.guests,
          pricePerNightSnapshot,
          totalAmount,
          specialRequests: input.specialRequests,
        });
        await client.query('RELEASE SAVEPOINT sp_booking_insert');
        break;
      } catch (err) {
        let savepointCleanupFailed = false;
        try {
          await client.query('ROLLBACK TO SAVEPOINT sp_booking_insert');
          await client.query('RELEASE SAVEPOINT sp_booking_insert');
        } catch {
          // Preserve the original error and avoid retrying on a broken transaction/socket.
          savepointCleanupFailed = true;
        }

        const pgCode = getPgErrorCode(err);
        const pgConstraint = getPgErrorConstraint(err) ?? '';

        if (pgCode === '23P01') {
          throw new HttpError(
            409,
            'BOOKING_CONFLICT',
            'The selected room is already booked for those dates.',
          );
        }

        if (
          !savepointCleanupFailed &&
          pgCode === '23505' &&
          pgConstraint.includes('reference_code')
        ) {
          if (attempt === MAX_REFERENCE_RETRIES - 1) {
            throw new HttpError(
              500,
              'INTERNAL_ERROR',
              'Could not allocate a unique booking reference. Please try again.',
            );
          }
          continue;
        }

        throw err;
      }
    }

    if (!inserted) {
      throw new HttpError(500, 'INTERNAL_ERROR', 'Booking creation failed unexpectedly.');
    }

    await client.query('COMMIT');

    const booking = mapBookingRow({
      ...inserted,
      room_name: room.name,
      room_type: room.room_type,
      room_image_url: room.image_url,
    });
    const bookingToken = signBookingToken(booking.id, booking.referenceCode);

    return { booking, bookingToken };
  } catch (err) {
    let destroyClient = false;
    try {
      await client.query('ROLLBACK');
    } catch {
      // Discard connection if ROLLBACK fails so a dirty client never returns to the pool.
      destroyClient = true;
    }
    if (destroyClient) {
      client.release(true);
      released = true;
    }
    throw err;
  } finally {
    if (!released) {
      client.release();
    }
  }
}

export async function lookupBooking(
  input: LookupBookingInput,
): Promise<{ booking: Booking; bookingToken: string }> {
  const row = await bookingsRepo.findBookingByReferenceAndEmail(
    input.referenceCode.trim(),
    input.customerEmail.trim(),
  );
  if (!row) {
    throw new HttpError(
      404,
      'NOT_FOUND',
      'No booking matched the provided reference code and email address.',
    );
  }

  const booking = mapBookingRow(row);
  const bookingToken = signBookingToken(booking.id, booking.referenceCode);
  return { booking, bookingToken };
}

export async function listMyBookings(user: AuthUser): Promise<Booking[]> {
  const rows = await bookingsRepo.findBookingsForUser(user.id);
  return rows.map(mapBookingRow);
}

export async function listAllBookings(query: ListBookingsQuery): Promise<Booking[]> {
  const rows = await bookingsRepo.findAllBookings(query);
  return rows.map(mapBookingRow);
}

export async function getBookingByIdOrRef(
  rawIdOrRef: string,
  user: AuthUser | undefined,
  bookingToken: BookingTokenPayload | undefined,
): Promise<Booking> {
  // Reject unauthenticated callers before DB lookup to prevent ID/reference enumeration.
  if (!user && !bookingToken) {
    throw new HttpError(401, 'UNAUTHORIZED', 'Authentication or a valid booking token is required.');
  }

  const identifier = parseBookingIdentifier(rawIdOrRef);
  const row = await loadBookingByIdentifier(identifier);
  if (!row) {
    throw new HttpError(404, 'NOT_FOUND', 'Booking not found.');
  }

  assertBookingAccess(row, user, bookingToken);
  return mapBookingRow(row);
}

export async function cancelBookingByIdOrRef(
  rawIdOrRef: string,
  user: AuthUser | undefined,
  bookingToken: BookingTokenPayload | undefined,
): Promise<Booking> {
  // Reject unauthenticated callers before DB lookup to prevent ID/reference enumeration.
  if (!user && !bookingToken) {
    throw new HttpError(401, 'UNAUTHORIZED', 'Authentication or a valid booking token is required.');
  }

  const identifier = parseBookingIdentifier(rawIdOrRef);
  const existing = await loadBookingByIdentifier(identifier);
  if (!existing) {
    throw new HttpError(404, 'NOT_FOUND', 'Booking not found.');
  }

  assertBookingAccess(existing, user, bookingToken);

  const updated = await bookingsRepo.cancelConfirmedBookingById(Number(existing.id));
  if (!updated) {
    throw new HttpError(409, 'ALREADY_CANCELLED', 'This booking has already been cancelled.');
  }

  return mapBookingRow(updated);
}
