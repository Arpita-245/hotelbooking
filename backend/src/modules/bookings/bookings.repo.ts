import type { PoolClient } from 'pg';
import { pool } from '../../db/pool';
import type { BookingRow } from '../../db/mappers';
import type { BookingStatus, RoomType } from '../../types/api';
import { escapeLikePattern } from '../../utils/sql';
import type { ListBookingsQuery } from './bookings.schema';

export interface LockedRoomRow {
  id: number;
  name: string;
  room_type: RoomType;
  price_per_night: string | number;
  image_url: string;
  max_guests: number;
  is_available: boolean;
}

export interface InsertedBookingCoreRow {
  id: number;
  reference_code: string;
  room_id: number;
  user_id: number | null;
  customer_name: string;
  customer_email: string;
  check_in_date: string | Date;
  check_out_date: string | Date;
  guests: number;
  nights: number;
  price_per_night_snapshot: string | number;
  total_amount: string | number;
  status: BookingStatus;
  special_requests: string | null;
  checked_in_at: Date | string | null;
  checked_out_at: Date | string | null;
  cancelled_at: Date | string | null;
  modified_at: Date | string | null;
  created_at: Date | string;
  updated_at: Date | string;
}

const BOOKING_CORE_COLUMNS = `
  id,
  reference_code,
  room_id,
  user_id,
  customer_name,
  customer_email,
  check_in_date,
  check_out_date,
  guests,
  nights,
  price_per_night_snapshot,
  total_amount,
  status,
  special_requests,
  checked_in_at,
  checked_out_at,
  cancelled_at,
  modified_at,
  created_at,
  updated_at
`;

const BOOKING_JOIN_COLUMNS = `
  b.id,
  b.reference_code,
  b.room_id,
  b.user_id,
  r.name AS room_name,
  r.room_type AS room_type,
  r.image_url AS room_image_url,
  b.customer_name,
  b.customer_email,
  b.check_in_date,
  b.check_out_date,
  b.guests,
  b.nights,
  b.price_per_night_snapshot,
  b.total_amount,
  b.status,
  b.special_requests,
  b.checked_in_at,
  b.checked_out_at,
  b.cancelled_at,
  b.modified_at,
  b.created_at,
  b.updated_at
`;

const SORT_COLUMN_MAP: Record<NonNullable<ListBookingsQuery['sortBy']>, string> = {
  createdAt: 'b.created_at',
  checkInDate: 'b.check_in_date',
  totalAmount: 'b.total_amount',
  status: 'b.status',
};

export async function lockRoomForBooking(
  client: PoolClient,
  roomId: number,
): Promise<LockedRoomRow | null> {
  const result = await client.query<LockedRoomRow>(
    `SELECT id, name, room_type, price_per_night, image_url, max_guests, is_available
     FROM rooms
     WHERE id = $1
     FOR UPDATE`,
    [roomId],
  );
  return result.rows[0] ?? null;
}

export async function lockBookingForUpdate(
  client: PoolClient,
  bookingId: number,
): Promise<InsertedBookingCoreRow | null> {
  const result = await client.query<InsertedBookingCoreRow>(
    `SELECT ${BOOKING_CORE_COLUMNS}
     FROM bookings
     WHERE id = $1
     FOR UPDATE`,
    [bookingId],
  );
  return result.rows[0] ?? null;
}

export async function insertBooking(
  client: PoolClient,
  input: {
    referenceCode: string;
    roomId: number;
    userId: number | null;
    customerName: string;
    customerEmail: string;
    checkInDate: string;
    checkOutDate: string;
    guests: number;
    pricePerNightSnapshot: number;
    totalAmount: number;
    specialRequests: string | null;
  },
): Promise<InsertedBookingCoreRow> {
  const result = await client.query<InsertedBookingCoreRow>(
    `INSERT INTO bookings (
       reference_code,
       room_id,
       user_id,
       customer_name,
       customer_email,
       check_in_date,
       check_out_date,
       guests,
       price_per_night_snapshot,
       total_amount,
       status,
       special_requests
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'confirmed', $11)
     RETURNING ${BOOKING_CORE_COLUMNS}`,
    [
      input.referenceCode,
      input.roomId,
      input.userId,
      input.customerName,
      input.customerEmail,
      input.checkInDate,
      input.checkOutDate,
      input.guests,
      input.pricePerNightSnapshot,
      input.totalAmount,
      input.specialRequests,
    ],
  );
  const row = result.rows[0];
  if (!row) {
    throw new Error('Booking insert did not return a row.');
  }
  return row;
}

export async function updateBookingDetails(
  client: PoolClient,
  input: {
    id: number;
    roomId: number;
    checkInDate: string;
    checkOutDate: string;
    guests: number;
    pricePerNightSnapshot: number;
    totalAmount: number;
    specialRequests: string | null;
  },
): Promise<InsertedBookingCoreRow | null> {
  const result = await client.query<InsertedBookingCoreRow>(
    `UPDATE bookings
     SET room_id = $2,
         check_in_date = $3,
         check_out_date = $4,
         guests = $5,
         price_per_night_snapshot = $6,
         total_amount = $7,
         special_requests = $8,
         modified_at = NOW()
     WHERE id = $1
       AND status = 'confirmed'
     RETURNING ${BOOKING_CORE_COLUMNS}`,
    [
      input.id,
      input.roomId,
      input.checkInDate,
      input.checkOutDate,
      input.guests,
      input.pricePerNightSnapshot,
      input.totalAmount,
      input.specialRequests,
    ],
  );
  return result.rows[0] ?? null;
}

export async function findBookingByReferenceAndEmail(
  referenceCode: string,
  customerEmail: string,
): Promise<BookingRow | null> {
  const result = await pool.query<BookingRow>(
    `SELECT ${BOOKING_JOIN_COLUMNS}
     FROM bookings b
     INNER JOIN rooms r ON r.id = b.room_id
     WHERE b.reference_code = UPPER($1)
       AND LOWER(b.customer_email) = LOWER($2)
     LIMIT 1`,
    [referenceCode, customerEmail],
  );
  return result.rows[0] ?? null;
}

export async function findBookingById(id: number): Promise<BookingRow | null> {
  const result = await pool.query<BookingRow>(
    `SELECT ${BOOKING_JOIN_COLUMNS}
     FROM bookings b
     INNER JOIN rooms r ON r.id = b.room_id
     WHERE b.id = $1
     LIMIT 1`,
    [id],
  );
  return result.rows[0] ?? null;
}

export async function findBookingByReferenceCode(referenceCode: string): Promise<BookingRow | null> {
  const result = await pool.query<BookingRow>(
    `SELECT ${BOOKING_JOIN_COLUMNS}
     FROM bookings b
     INNER JOIN rooms r ON r.id = b.room_id
     WHERE b.reference_code = UPPER($1)
     LIMIT 1`,
    [referenceCode],
  );
  return result.rows[0] ?? null;
}

export async function findBookingsForUser(userId: number): Promise<BookingRow[]> {
  const result = await pool.query<BookingRow>(
    `SELECT ${BOOKING_JOIN_COLUMNS}
     FROM bookings b
     INNER JOIN rooms r ON r.id = b.room_id
     WHERE b.user_id = $1
     ORDER BY b.created_at DESC, b.id DESC`,
    [userId],
  );
  return result.rows;
}

export async function findAllBookings(
  filters: ListBookingsQuery,
  limitOverride?: number,
): Promise<{ rows: BookingRow[]; total: number }> {
  const conditions: string[] = [];
  const params: unknown[] = [];

  if (filters.status) {
    params.push(filters.status);
    conditions.push(`b.status = $${params.length}`);
  }

  if (filters.email) {
    params.push(`%${escapeLikePattern(filters.email)}%`);
    conditions.push(`b.customer_email ILIKE $${params.length} ESCAPE '\\'`);
  }

  if (filters.search) {
    params.push(`%${escapeLikePattern(filters.search)}%`);
    const idx = params.length;
    conditions.push(
      `(b.reference_code ILIKE $${idx} ESCAPE '\\' OR b.customer_name ILIKE $${idx} ESCAPE '\\' OR b.customer_email ILIKE $${idx} ESCAPE '\\' OR r.name ILIKE $${idx} ESCAPE '\\')`,
    );
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const countRes = await pool.query<{ total: number }>(
    `SELECT COUNT(*)::int AS total
     FROM bookings b
     INNER JOIN rooms r ON r.id = b.room_id
     ${whereClause}`,
    params,
  );
  const total = countRes.rows[0]?.total ?? 0;

  const sortColumn = SORT_COLUMN_MAP[filters.sortBy ?? 'createdAt'];
  const sortDirection = (filters.sortDir ?? 'desc').toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

  let paginationSql = '';
  const queryParams = [...params];
  if (limitOverride !== undefined) {
    queryParams.push(limitOverride);
    paginationSql = `LIMIT $${queryParams.length}`;
    if (filters.page !== undefined) {
      const offset = (filters.page - 1) * limitOverride;
      queryParams.push(offset);
      paginationSql += ` OFFSET $${queryParams.length}`;
    }
  }

  const result = await pool.query<BookingRow>(
    `SELECT ${BOOKING_JOIN_COLUMNS}
     FROM bookings b
     INNER JOIN rooms r ON r.id = b.room_id
     ${whereClause}
     ORDER BY ${sortColumn} ${sortDirection}, b.id DESC
     ${paginationSql}`,
    queryParams,
  );
  return { rows: result.rows, total };
}

export async function transitionBookingStatus(
  id: number,
  fromStatus: BookingStatus,
  toStatus: BookingStatus,
  timestampColumn: 'checked_in_at' | 'checked_out_at' | 'cancelled_at',
  db: Pick<PoolClient, 'query'> = pool,
): Promise<BookingRow | null> {
  const result = await db.query<BookingRow>(
    `WITH updated AS (
       UPDATE bookings
       SET status = $3,
           ${timestampColumn} = NOW()
       WHERE id = $1
         AND status = $2
       RETURNING ${BOOKING_CORE_COLUMNS}
     )
     SELECT
       u.id,
       u.reference_code,
       u.room_id,
       u.user_id,
       r.name AS room_name,
       r.room_type AS room_type,
       r.image_url AS room_image_url,
       u.customer_name,
       u.customer_email,
       u.check_in_date,
       u.check_out_date,
       u.guests,
       u.nights,
       u.price_per_night_snapshot,
       u.total_amount,
       u.status,
       u.special_requests,
       u.checked_in_at,
       u.checked_out_at,
       u.cancelled_at,
       u.modified_at,
       u.created_at,
       u.updated_at
     FROM updated u
     INNER JOIN rooms r ON r.id = u.room_id`,
    [id, fromStatus, toStatus],
  );
  return result.rows[0] ?? null;
}

export async function cancelConfirmedBookingById(
  id: number,
  db: Pick<PoolClient, 'query'> = pool,
): Promise<BookingRow | null> {
  return transitionBookingStatus(id, 'confirmed', 'cancelled', 'cancelled_at', db);
}
