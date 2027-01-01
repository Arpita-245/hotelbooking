import { mapBookingRow, type BookingRow } from '../../db/mappers';
import { pool } from '../../db/pool';
import { getPgErrorCode, getPgErrorConstraint } from '../../middleware/errorHandler';
import type { AuthUser, Booking, BookingTokenPayload } from '../../types/api';
import { diffDaysUtc, getTodayUtcDateString, MAX_STAY_NIGHTS } from '../../utils/dates';
import { HttpError } from '../../utils/httpError';
import { generateReferenceCode } from '../../utils/reference';
import { MAX_PG_INT } from '../../utils/sql';
import { signBookingToken } from '../../utils/tokens';
import { recordAuditLog } from '../audit/audit.service';
import {
  emitAdminAuditChanged,
  emitAdminBookingEvent,
  emitAvailabilityChanged,
} from '../events/events.hub';
import * as bookingsRepo from './bookings.repo';
import type {
  CreateBookingInput,
  ListBookingsQuery,
  LookupBookingInput,
  ModifyBookingInput,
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

function toIsoDate(value: string | Date): string {
  if (typeof value === 'string') return value.slice(0, 10);
  const y = value.getUTCFullYear();
  const m = String(value.getUTCMonth() + 1).padStart(2, '0');
  const d = String(value.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export async function createBooking(
  input: CreateBookingInput,
  currentUser: AuthUser | undefined,
  requestId?: string,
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

    await recordAuditLog(
      {
        requestId,
        actorUserId: currentUser?.id ?? null,
        actorRole: currentUser?.role ?? 'guest',
        action: 'booking.created',
        entityType: 'booking',
        entityId: inserted.reference_code,
        metadata: {
          bookingId: Number(inserted.id),
          roomId: room.id,
          checkInDate: input.checkInDate,
          checkOutDate: input.checkOutDate,
          totalAmount,
        },
      },
      client,
    );

    await client.query('COMMIT');

    const booking = mapBookingRow({
      ...inserted,
      room_name: room.name,
      room_type: room.room_type,
      room_image_url: room.image_url,
    });
    const bookingToken = signBookingToken(booking.id, booking.referenceCode);

    emitAvailabilityChanged(room.id);
    emitAdminBookingEvent('booking.created', booking.id, room.id);
    emitAdminAuditChanged();

    return { booking, bookingToken };
  } catch (err) {
    let destroyClient = false;
    try {
      await client.query('ROLLBACK');
    } catch {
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

export async function modifyBookingByIdOrRef(
  rawIdOrRef: string,
  input: ModifyBookingInput,
  user: AuthUser | undefined,
  bookingToken: BookingTokenPayload | undefined,
  requestId?: string,
): Promise<Booking> {
  if (!user && !bookingToken) {
    throw new HttpError(401, 'UNAUTHORIZED', 'Authentication or a valid booking token is required.');
  }

  const identifier = parseBookingIdentifier(rawIdOrRef);
  const precheck = await loadBookingByIdentifier(identifier);
  if (!precheck) {
    throw new HttpError(404, 'NOT_FOUND', 'Booking not found.');
  }
  assertBookingAccess(precheck, user, bookingToken);

  const client = await pool.connect();
  let released = false;

  try {
    await client.query('BEGIN');
    const current = await bookingsRepo.lockBookingForUpdate(client, Number(precheck.id));
    if (!current) {
      throw new HttpError(404, 'NOT_FOUND', 'Booking not found.');
    }

    if (current.status !== 'confirmed') {
      throw new HttpError(
        409,
        'INVALID_STATUS_TRANSITION',
        `Only confirmed bookings can be modified (current status: ${current.status}).`,
      );
    }

    const targetRoomId = input.roomId ?? Number(current.room_id);
    const room = await bookingsRepo.lockRoomForBooking(client, targetRoomId);
    if (!room) {
      throw new HttpError(404, 'NOT_FOUND', 'Selected room was not found.');
    }
    if (targetRoomId !== Number(current.room_id) && !room.is_available) {
      throw new HttpError(
        409,
        'ROOM_UNAVAILABLE',
        'The requested room is currently unavailable for booking.',
      );
    }

    const nextCheckIn = input.checkInDate ?? toIsoDate(current.check_in_date);
    const nextCheckOut = input.checkOutDate ?? toIsoDate(current.check_out_date);
    const nextGuests = input.guests ?? Number(current.guests);
    const nextSpecialRequests =
      input.specialRequests !== undefined ? input.specialRequests : current.special_requests;

    const todayUtc = getTodayUtcDateString();
    if (nextCheckIn < todayUtc) {
      throw new HttpError(400, 'VALIDATION_ERROR', `checkInDate must be on or after ${todayUtc} (UTC).`, {
        checkInDate: [`Check-in date must be on or after ${todayUtc} (UTC).`],
      });
    }
    if (nextCheckOut <= nextCheckIn) {
      throw new HttpError(400, 'VALIDATION_ERROR', 'checkOutDate must be after checkInDate.', {
        checkOutDate: ['Check-out date must be after check-in date.'],
      });
    }
    const nights = diffDaysUtc(nextCheckIn, nextCheckOut);
    if (nights > MAX_STAY_NIGHTS) {
      throw new HttpError(400, 'VALIDATION_ERROR', `Stays cannot exceed ${MAX_STAY_NIGHTS} nights.`, {
        checkOutDate: [`Stays cannot exceed ${MAX_STAY_NIGHTS} nights.`],
      });
    }
    if (nextGuests > Number(room.max_guests)) {
      throw new HttpError(
        400,
        'CAPACITY_EXCEEDED',
        `This room accommodates up to ${room.max_guests} guest(s).`,
        { guests: [`Maximum capacity for this room is ${room.max_guests} guest(s).`] },
      );
    }

    // Preserve historical snapshot rate when staying in same room; recalculate from room rate if switching rooms.
    const unitPriceCents =
      targetRoomId === Number(current.room_id)
        ? Math.round(Number(current.price_per_night_snapshot) * 100)
        : Math.round(Number(room.price_per_night) * 100);
    const pricePerNightSnapshot = unitPriceCents / 100;
    const totalAmount = (unitPriceCents * nights) / 100;

    let updated: bookingsRepo.InsertedBookingCoreRow | null = null;
    try {
      updated = await bookingsRepo.updateBookingDetails(client, {
        id: Number(current.id),
        roomId: room.id,
        checkInDate: nextCheckIn,
        checkOutDate: nextCheckOut,
        guests: nextGuests,
        pricePerNightSnapshot,
        totalAmount,
        specialRequests: nextSpecialRequests,
      });
    } catch (err) {
      if (getPgErrorCode(err) === '23P01') {
        throw new HttpError(
          409,
          'BOOKING_CONFLICT',
          'The selected room is already booked for those updated dates.',
        );
      }
      throw err;
    }

    if (!updated) {
      throw new HttpError(409, 'INVALID_STATUS_TRANSITION', 'Booking could not be modified.');
    }

    await recordAuditLog(
      {
        requestId,
        actorUserId: user?.id ?? null,
        actorRole: user?.role ?? 'guest_token',
        action: 'booking.modified',
        entityType: 'booking',
        entityId: updated.reference_code,
        metadata: {
          bookingId: Number(updated.id),
          previousRoomId: Number(current.room_id),
          roomId: room.id,
          checkInDate: nextCheckIn,
          checkOutDate: nextCheckOut,
          guests: nextGuests,
          totalAmount,
        },
      },
      client,
    );

    await client.query('COMMIT');

    const booking = mapBookingRow({
      ...updated,
      room_name: room.name,
      room_type: room.room_type,
      room_image_url: room.image_url,
    });

    emitAvailabilityChanged(Number(current.room_id));
    if (room.id !== Number(current.room_id)) {
      emitAvailabilityChanged(room.id);
    }
    emitAdminBookingEvent('booking.modified', booking.id, room.id);
    emitAdminAuditChanged();

    return booking;
  } catch (err) {
    let destroyClient = false;
    try {
      await client.query('ROLLBACK');
    } catch {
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

export async function listAllBookings(
  query: ListBookingsQuery,
  options?: { maxLimit?: number },
): Promise<{ bookings: Booking[]; total: number; page: number; limit: number | null }> {
  const maxLimit = options?.maxLimit ?? 200;
  const hasPagination = query.page !== undefined || query.limit !== undefined;
  const limit = hasPagination ? Math.min(query.limit ?? 20, maxLimit) : null;
  const page = query.page ?? 1;

  const { rows, total } = await bookingsRepo.findAllBookings(
    { ...query, page },
    limit ?? undefined,
  );
  return {
    bookings: rows.map(mapBookingRow),
    total,
    page,
    limit,
  };
}

export async function getBookingByIdOrRef(
  rawIdOrRef: string,
  user: AuthUser | undefined,
  bookingToken: BookingTokenPayload | undefined,
): Promise<Booking> {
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

export async function checkInBooking(
  rawIdOrRef: string,
  actor: AuthUser,
  requestId?: string,
): Promise<Booking> {
  const identifier = parseBookingIdentifier(rawIdOrRef);
  const existing = await loadBookingByIdentifier(identifier);
  if (!existing) {
    throw new HttpError(404, 'NOT_FOUND', 'Booking not found.');
  }
  const client = await pool.connect();
  let released = false;
  try {
    await client.query('BEGIN');
    // Read the final dates under the same lock used by booking edits.
    const current = await bookingsRepo.lockBookingForUpdate(client, Number(existing.id));
    if (!current || current.status !== 'confirmed') {
      throw new HttpError(
        409,
        'INVALID_STATUS_TRANSITION',
        current
          ? `Only confirmed bookings can be checked in (current status: ${current.status}).`
          : 'Only confirmed bookings can be checked in.',
      );
    }
    const today = getTodayUtcDateString();
    if (today < toIsoDate(current.check_in_date) || today >= toIsoDate(current.check_out_date)) {
      throw new HttpError(409, 'INVALID_STATUS_TRANSITION', 'Check-in is only allowed during the reserved stay (UTC).');
    }
    const updated = await bookingsRepo.transitionBookingStatus(
      Number(existing.id),
      'confirmed',
      'checked_in',
      'checked_in_at',
      client,
    );
    if (!updated) {
      throw new HttpError(409, 'INVALID_STATUS_TRANSITION', 'Booking status changed concurrently.');
    }

    await recordAuditLog(
      {
        requestId,
        actorUserId: actor.id,
        actorRole: actor.role,
        action: 'booking.checked_in',
        entityType: 'booking',
        entityId: updated.reference_code,
        metadata: { bookingId: Number(updated.id), roomId: Number(updated.room_id) },
      },
      client,
    );

    await client.query('COMMIT');
    const booking = mapBookingRow(updated);
    emitAvailabilityChanged(booking.roomId);
    emitAdminBookingEvent('booking.checked_in', booking.id, booking.roomId);
    emitAdminAuditChanged();
    return booking;
  } catch (err) {
    let destroyClient = false;
    try {
      await client.query('ROLLBACK');
    } catch {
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

export async function checkOutBooking(
  rawIdOrRef: string,
  actor: AuthUser,
  requestId?: string,
): Promise<Booking> {
  const identifier = parseBookingIdentifier(rawIdOrRef);
  const existing = await loadBookingByIdentifier(identifier);
  if (!existing) {
    throw new HttpError(404, 'NOT_FOUND', 'Booking not found.');
  }
  if (existing.status !== 'checked_in') {
    throw new HttpError(
      409,
      'INVALID_STATUS_TRANSITION',
      `Only checked-in bookings can be checked out (current status: ${existing.status}).`,
    );
  }

  const client = await pool.connect();
  let released = false;
  try {
    await client.query('BEGIN');
    const updated = await bookingsRepo.transitionBookingStatus(
      Number(existing.id),
      'checked_in',
      'checked_out',
      'checked_out_at',
      client,
    );
    if (!updated) {
      throw new HttpError(409, 'INVALID_STATUS_TRANSITION', 'Booking status changed concurrently.');
    }

    await recordAuditLog(
      {
        requestId,
        actorUserId: actor.id,
        actorRole: actor.role,
        action: 'booking.checked_out',
        entityType: 'booking',
        entityId: updated.reference_code,
        metadata: { bookingId: Number(updated.id), roomId: Number(updated.room_id) },
      },
      client,
    );

    await client.query('COMMIT');
    const booking = mapBookingRow(updated);
    emitAvailabilityChanged(booking.roomId);
    emitAdminBookingEvent('booking.checked_out', booking.id, booking.roomId);
    emitAdminAuditChanged();
    return booking;
  } catch (err) {
    let destroyClient = false;
    try {
      await client.query('ROLLBACK');
    } catch {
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

export async function cancelBookingByIdOrRef(
  rawIdOrRef: string,
  user: AuthUser | undefined,
  bookingToken: BookingTokenPayload | undefined,
  requestId?: string,
): Promise<Booking> {
  if (!user && !bookingToken) {
    throw new HttpError(401, 'UNAUTHORIZED', 'Authentication or a valid booking token is required.');
  }

  const identifier = parseBookingIdentifier(rawIdOrRef);
  const existing = await loadBookingByIdentifier(identifier);
  if (!existing) {
    throw new HttpError(404, 'NOT_FOUND', 'Booking not found.');
  }

  assertBookingAccess(existing, user, bookingToken);

  if (existing.status === 'cancelled') {
    throw new HttpError(409, 'ALREADY_CANCELLED', 'This booking has already been cancelled.');
  }
  if (existing.status !== 'confirmed') {
    throw new HttpError(
      409,
      'INVALID_STATUS_TRANSITION',
      `Bookings with status "${existing.status}" cannot be cancelled.`,
    );
  }

  const client = await pool.connect();
  let released = false;
  try {
    await client.query('BEGIN');
    const updated = await bookingsRepo.cancelConfirmedBookingById(Number(existing.id), client);
    if (!updated) {
      const latest = await bookingsRepo.lockBookingForUpdate(client, Number(existing.id));
      if (latest && latest.status === 'cancelled') {
        throw new HttpError(409, 'ALREADY_CANCELLED', 'This booking has already been cancelled.');
      }
      throw new HttpError(
        409,
        'INVALID_STATUS_TRANSITION',
        latest
          ? `Bookings with status "${latest.status}" cannot be cancelled.`
          : 'Booking status changed concurrently.',
      );
    }

    await recordAuditLog(
      {
        requestId,
        actorUserId: user?.id ?? null,
        actorRole: user?.role ?? 'guest_token',
        action: 'booking.cancelled',
        entityType: 'booking',
        entityId: updated.reference_code,
        metadata: { bookingId: Number(updated.id), roomId: Number(updated.room_id) },
      },
      client,
    );

    await client.query('COMMIT');
    const booking = mapBookingRow(updated);
    emitAvailabilityChanged(booking.roomId);
    emitAdminBookingEvent('booking.cancelled', booking.id, booking.roomId);
    emitAdminAuditChanged();
    return booking;
  } catch (err) {
    let destroyClient = false;
    try {
      await client.query('ROLLBACK');
    } catch {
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
