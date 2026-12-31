import { pool } from '../../db/pool';
import type { BookedRangeRow, RoomRow } from '../../db/mappers';
import { getTodayUtcDateString } from '../../utils/dates';
import { escapeLikePattern } from '../../utils/sql';
import type { CreateRoomInput, ListRoomsQuery, UpdateRoomInput } from './rooms.schema';

const ROOM_COLUMNS = `
  r.id,
  r.name,
  r.room_type,
  r.price_per_night,
  r.description,
  r.image_url,
  r.max_guests,
  r.amenities,
  r.is_available,
  r.created_at,
  r.updated_at
`;

export async function findRooms(
  filters: ListRoomsQuery,
  allowUnavailable: boolean,
): Promise<RoomRow[]> {
  const conditions: string[] = [];
  const params: unknown[] = [];

  const mustBeAvailable = Boolean(filters.checkIn && filters.checkOut) || !allowUnavailable;
  if (mustBeAvailable) {
    conditions.push('r.is_available = TRUE');
  }

  if (filters.roomType) {
    params.push(filters.roomType);
    conditions.push(`r.room_type = $${params.length}`);
  }

  if (filters.minPrice !== undefined) {
    params.push(filters.minPrice);
    conditions.push(`r.price_per_night >= $${params.length}`);
  }

  if (filters.maxPrice !== undefined) {
    params.push(filters.maxPrice);
    conditions.push(`r.price_per_night <= $${params.length}`);
  }

  if (filters.guests !== undefined) {
    params.push(filters.guests);
    conditions.push(`r.max_guests >= $${params.length}`);
  }

  if (filters.search) {
    params.push(`%${escapeLikePattern(filters.search)}%`);
    const idx = params.length;
    conditions.push(
      `(r.name ILIKE $${idx} ESCAPE '\\' OR r.description ILIKE $${idx} ESCAPE '\\' OR r.room_type ILIKE $${idx} ESCAPE '\\' OR array_to_string(r.amenities, ' ') ILIKE $${idx} ESCAPE '\\')`,
    );
  }

  if (filters.checkIn && filters.checkOut) {
    params.push(filters.checkIn);
    const checkInIdx = params.length;
    params.push(filters.checkOut);
    const checkOutIdx = params.length;
    conditions.push(
      `NOT EXISTS (
        SELECT 1
        FROM bookings b
        WHERE b.room_id = r.id
          AND b.status IN ('confirmed', 'checked_in')
          AND daterange(b.check_in_date, b.check_out_date, '[)')
              && daterange($${checkInIdx}::date, $${checkOutIdx}::date, '[)')
      )`,
    );
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const query = `
    SELECT ${ROOM_COLUMNS}
    FROM rooms r
    ${whereClause}
    ORDER BY r.price_per_night ASC, r.id ASC
  `;

  const result = await pool.query<RoomRow>(query, params);
  return result.rows;
}

export async function findRoomById(id: number): Promise<RoomRow | null> {
  const result = await pool.query<RoomRow>(
    `SELECT ${ROOM_COLUMNS}
     FROM rooms r
     WHERE r.id = $1`,
    [id],
  );
  return result.rows[0] ?? null;
}

export async function findUpcomingBookedRanges(roomId: number): Promise<BookedRangeRow[]> {
  const todayUtc = getTodayUtcDateString();
  const result = await pool.query<BookedRangeRow>(
    `SELECT check_in_date, check_out_date
     FROM bookings
     WHERE room_id = $1
       AND status IN ('confirmed', 'checked_in')
       AND check_out_date > $2::date
     ORDER BY check_in_date ASC`,
    [roomId, todayUtc],
  );
  return result.rows;
}

export async function createRoom(input: CreateRoomInput): Promise<RoomRow> {
  const result = await pool.query<RoomRow>(
    `INSERT INTO rooms (
       name,
       room_type,
       price_per_night,
       description,
       image_url,
       max_guests,
       amenities,
       is_available
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING
       id, name, room_type, price_per_night, description,
       image_url, max_guests, amenities, is_available, created_at, updated_at`,
    [
      input.name,
      input.roomType,
      input.pricePerNight,
      input.description,
      input.imageUrl,
      input.maxGuests,
      input.amenities,
      input.isAvailable,
    ],
  );
  const row = result.rows[0];
  if (!row) {
    throw new Error('Room insert did not return a row.');
  }
  return row;
}

export async function updateRoom(id: number, input: UpdateRoomInput): Promise<RoomRow | null> {
  const setClauses: string[] = [];
  const params: unknown[] = [];

  if (input.name !== undefined) {
    params.push(input.name);
    setClauses.push(`name = $${params.length}`);
  }
  if (input.roomType !== undefined) {
    params.push(input.roomType);
    setClauses.push(`room_type = $${params.length}`);
  }
  if (input.pricePerNight !== undefined) {
    params.push(input.pricePerNight);
    setClauses.push(`price_per_night = $${params.length}`);
  }
  if (input.description !== undefined) {
    params.push(input.description);
    setClauses.push(`description = $${params.length}`);
  }
  if (input.imageUrl !== undefined) {
    params.push(input.imageUrl);
    setClauses.push(`image_url = $${params.length}`);
  }
  if (input.maxGuests !== undefined) {
    params.push(input.maxGuests);
    setClauses.push(`max_guests = $${params.length}`);
  }
  if (input.amenities !== undefined) {
    params.push(input.amenities);
    setClauses.push(`amenities = $${params.length}`);
  }
  if (input.isAvailable !== undefined) {
    params.push(input.isAvailable);
    setClauses.push(`is_available = $${params.length}`);
  }

  if (setClauses.length === 0) {
    return findRoomById(id);
  }

  params.push(id);
  const result = await pool.query<RoomRow>(
    `UPDATE rooms
     SET ${setClauses.join(', ')}
     WHERE id = $${params.length}
     RETURNING
       id, name, room_type, price_per_night, description,
       image_url, max_guests, amenities, is_available, created_at, updated_at`,
    params,
  );
  return result.rows[0] ?? null;
}

export async function deleteRoomById(id: number): Promise<boolean> {
  const result = await pool.query<{ id: number }>(
    `DELETE FROM rooms
     WHERE id = $1
     RETURNING id`,
    [id],
  );
  return (result.rowCount ?? 0) > 0;
}
