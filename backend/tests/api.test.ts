import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcryptjs';
import type { Express } from 'express';
import jwt from 'jsonwebtoken';
import { Pool } from 'pg';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

type RoomType = 'Single' | 'Double' | 'Deluxe' | 'Suite' | 'Family';
type BookingStatus = 'confirmed' | 'cancelled';

interface RoomResponse {
  id: number;
  name: string;
  roomType: RoomType;
  pricePerNight: number;
  description: string;
  imageUrl: string;
  maxGuests: number;
  amenities: string[];
  isAvailable: boolean;
  createdAt: string;
  updatedAt: string;
}

interface BookedRange {
  checkInDate: string;
  checkOutDate: string;
}

interface RoomDetailResponse extends RoomResponse {
  bookedRanges: BookedRange[];
}

interface BookingResponse {
  id: number;
  referenceCode: string;
  roomId: number;
  roomName: string;
  roomType: RoomType;
  roomImageUrl: string;
  customerName: string;
  customerEmail: string;
  checkInDate: string;
  checkOutDate: string;
  guests: number;
  nights: number;
  pricePerNightSnapshot: number;
  totalAmount: number;
  status: BookingStatus;
  specialRequests: string | null;
  createdAt: string;
  updatedAt: string;
}

interface AuthUserResponse {
  id: number;
  fullName: string;
  email: string;
  role: 'guest' | 'admin';
}

interface AdminStatsResponse {
  totalRooms: number;
  availableRooms: number;
  totalBookings: number;
  confirmedBookings: number;
  cancelledBookings: number;
  totalRevenue: number;
}

interface SuccessEnvelope<T, M = Record<string, unknown>> {
  data: T;
  meta?: M;
}

interface ErrorEnvelope {
  error: {
    code: string;
    message: string;
    details?: Record<string, string[]>;
  };
}

interface DbBookingRow {
  id: number;
  reference_code: string;
  room_id: number;
  user_id: number | null;
  customer_name: string;
  customer_email: string;
  check_in_date: string;
  check_out_date: string;
  guests: number;
  nights: number;
  price_per_night_snapshot: string;
  total_amount: string;
  status: BookingStatus;
  special_requests: string | null;
}

interface SeededRoomIds {
  deluxeId: number;
  doubleDecimalId: number;
  suiteId: number;
  singleId: number;
  unavailableId: number;
}

const DEFAULT_TEST_DATABASE_URL = 'postgresql://localhost:5432/hotel_booking_test';
const TEST_ORIGIN = 'http://localhost:5173';
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SCHEMA_SQL_PATH = path.resolve(__dirname, '../../database/schema.sql');

const ADMIN_EMAIL = process.env.TEST_ADMIN_EMAIL ?? 'qa-admin@aurelia-test.local';
const ADMIN_PASSWORD = process.env.TEST_ADMIN_PASSWORD ?? `QaAdm!${randomBytes(12).toString('hex')}`;
const ADMIN_FULL_NAME = 'Aurelia QA Admin';

const GUEST_A_EMAIL = 'guest-a@aurelia-test.local';
const GUEST_A_PASSWORD = `QaGstA!${randomBytes(12).toString('hex')}`;
const GUEST_A_NAME = 'Elena Vance';

const GUEST_B_EMAIL = 'guest-b@aurelia-test.local';
const GUEST_B_PASSWORD = `QaGstB!${randomBytes(12).toString('hex')}`;
const GUEST_B_NAME = 'Marcus Thorne';

const REFERENCE_CODE_REGEX = /^AGH-\d{4}-[A-Z0-9]{6}$/;

function assertSafeTestDatabaseUrl(rawUrl: string): string {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error(`Invalid TEST_DATABASE_URL: ${rawUrl}`);
  }
  const dbName = parsed.pathname.replace(/^\//, '');
  if (!dbName || !dbName.toLowerCase().includes('test')) {
    throw new Error(
      `Refusing to run destructive QA tests against non-test database "${dbName}". ` +
        'TEST_DATABASE_URL must target a database whose name includes "test".',
    );
  }
  return rawUrl;
}

function futureDate(daysFromToday: number): string {
  const date = new Date();
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCDate(date.getUTCDate() + daysFromToday);
  return date.toISOString().slice(0, 10);
}

function pastDate(daysAgo: number): string {
  return futureDate(-daysAgo);
}

function isPgErrorWithCode(error: unknown, code: string): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: unknown }).code === code
  );
}

function assertNoCustomerPii(payload: unknown, forbiddenStrings: string[]): void {
  const serialized = JSON.stringify(payload);
  const lower = serialized.toLowerCase();
  const forbiddenKeys = [
    '"customerName"',
    '"customer_name"',
    '"customerEmail"',
    '"customer_email"',
    '"referenceCode"',
    '"reference_code"',
    '"specialRequests"',
    '"special_requests"',
    '"bookings"',
    '"bookingId"',
    '"userId"',
    '"user_id"',
  ];

  for (const key of forbiddenKeys) {
    expect(serialized).not.toContain(key);
  }
  for (const value of forbiddenStrings) {
    expect(lower).not.toContain(value.toLowerCase());
  }
}

let app: Express;
let testPool: Pool;
let appPoolToClose: Pool | null = null;
let rooms: SeededRoomIds;
let adminToken: string;
let guestAToken: string;
let guestBToken: string;
let guestAUserId: number;
let guestBUserId: number;

async function assertConnectedToTestDb(): Promise<void> {
  const res = await testPool.query<{ db: string }>('SELECT current_database() AS db');
  const currentDb = res.rows[0]?.db ?? '';
  if (!currentDb.toLowerCase().includes('test')) {
    throw new Error(
      `Safety abort: connected database "${currentDb}" does not contain "test" in its name.`,
    );
  }
}

async function seedRooms(): Promise<SeededRoomIds> {
  const insertRoomSql = `
    INSERT INTO rooms (name, room_type, price_per_night, description, image_url, max_guests, amenities, is_available)
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
    RETURNING id
  `;

  const deluxe = await testPool.query<{ id: number }>(insertRoomSql, [
    'Brass Terrace Deluxe',
    'Deluxe',
    259.0,
    'Sunlit corner room with private brass terrace and espresso bar.',
    '/images/room-deluxe-terrace.png',
    3,
    ['King Bed', 'Terrace', 'Espresso Bar', 'Wi-Fi'],
    true,
  ]);

  const doubleDecimal = await testPool.query<{ id: number }>(insertRoomSql, [
    'Botanical Garden Double',
    'Double',
    199.5,
    'Serene double overlooking the courtyard garden with soaking tub.',
    '/images/room-double-garden.png',
    2,
    ['Queen Bed', 'Garden View', 'Soaking Tub', 'Wi-Fi'],
    true,
  ]);

  const suite = await testPool.query<{ id: number }>(insertRoomSql, [
    'The Aurelia Signature Suite',
    'Suite',
    429.0,
    'Grand salon suite featuring limestone hearth and butler pantry.',
    '/images/room-suite-aurelia.png',
    4,
    ['King Bed', 'Living Salon', 'Fireplace', 'Butler Service'],
    true,
  ]);

  const single = await testPool.query<{ id: number }>(insertRoomSql, [
    'Quiet Atelier Single',
    'Single',
    119.0,
    'Compact editorial single room with walnut writing desk.',
    '/images/room-single-quiet.png',
    1,
    ['Twin XL Bed', 'Writing Desk', 'Rain Shower', 'Wi-Fi'],
    true,
  ]);

  const unavailable = await testPool.query<{ id: number }>(insertRoomSql, [
    'Maintenance Heritage Room',
    'Double',
    179.0,
    'Temporarily out of inventory for restoration work.',
    '/images/room-double-classic.png',
    2,
    ['Queen Bed', 'Wi-Fi'],
    false,
  ]);

  return {
    deluxeId: deluxe.rows[0].id,
    doubleDecimalId: doubleDecimal.rows[0].id,
    suiteId: suite.rows[0].id,
    singleId: single.rows[0].id,
    unavailableId: unavailable.rows[0].id,
  };
}

async function createConfirmedBooking(overrides?: {
  roomId?: number;
  customerName?: string;
  customerEmail?: string;
  checkInDate?: string;
  checkOutDate?: string;
  guests?: number;
  specialRequests?: string;
  bearerToken?: string;
}): Promise<{ status: number; body: SuccessEnvelope<BookingResponse, { bookingToken: string }> }> {
  const req = request(app).post('/api/bookings');
  if (overrides?.bearerToken) {
    req.set('Authorization', `Bearer ${overrides.bearerToken}`);
  }
  const res = await req.send({
    roomId: overrides?.roomId ?? rooms.deluxeId,
    customerName: overrides?.customerName ?? 'Claire Beaumont',
    customerEmail: overrides?.customerEmail ?? 'claire.beaumont@example.com',
    checkInDate: overrides?.checkInDate ?? futureDate(10),
    checkOutDate: overrides?.checkOutDate ?? futureDate(13),
    guests: overrides?.guests ?? 2,
    ...(overrides?.specialRequests !== undefined
      ? { specialRequests: overrides.specialRequests }
      : {}),
  });
  return {
    status: res.status,
    body: res.body as SuccessEnvelope<BookingResponse, { bookingToken: string }>,
  };
}

describe('Aurelia Grand Hotel API integration suite', () => {
  beforeAll(async () => {
    const safeTestUrl = assertSafeTestDatabaseUrl(
      process.env.TEST_DATABASE_URL ?? DEFAULT_TEST_DATABASE_URL,
    );

    process.env.NODE_ENV = 'test';
    process.env.TEST_DATABASE_URL = safeTestUrl;
    if (process.env.DATABASE_URL === safeTestUrl) {
      throw new Error('Use a dedicated TEST_DATABASE_URL distinct from DATABASE_URL.');
    }
    process.env.DATABASE_URL ??= 'postgresql://localhost:1/unused';
    process.env.FRONTEND_ORIGIN = process.env.FRONTEND_ORIGIN ?? TEST_ORIGIN;
    process.env.ADMIN_EMAIL = ADMIN_EMAIL;
    process.env.ADMIN_PASSWORD = ADMIN_PASSWORD;
    process.env.ADMIN_FULL_NAME = ADMIN_FULL_NAME;
    if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
      process.env.JWT_SECRET = randomBytes(32).toString('hex');
    }

    testPool = new Pool({ connectionString: safeTestUrl });
    await assertConnectedToTestDb();

    const schemaSql = readFileSync(SCHEMA_SQL_PATH, 'utf8');
    await testPool.query(schemaSql);

    // Ensure clean baseline including users once at suite startup.
    await testPool.query('TRUNCATE TABLE bookings, rooms, users RESTART IDENTITY CASCADE');

    const adminHash = await bcrypt.hash(ADMIN_PASSWORD, 12);
    await testPool.query(
      `INSERT INTO users (full_name, email, password_hash, role) VALUES ($1, $2, $3, 'admin')`,
      [ADMIN_FULL_NAME, ADMIN_EMAIL, adminHash],
    );

    const appModule = (await import('../src/app.js')) as { createApp: () => Express };
    app = appModule.createApp();

    try {
      const poolModule = (await import('../src/db/pool.js')) as { pool?: Pool };
      appPoolToClose = poolModule.pool ?? null;
    } catch {
      appPoolToClose = null;
    }

    // Authenticate seeded admin and register two distinct guest accounts once
    // so auth rate limits are never tripped across test cases.
    const adminLoginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD });
    expect(adminLoginRes.status).toBe(200);
    const adminBody = adminLoginRes.body as SuccessEnvelope<AuthUserResponse, { token: string }>;
    adminToken = adminBody.meta?.token ?? '';
    expect(adminToken.length).toBeGreaterThan(20);

    const guestARes = await request(app).post('/api/auth/register').send({
      fullName: GUEST_A_NAME,
      email: GUEST_A_EMAIL,
      password: GUEST_A_PASSWORD,
      role: 'admin', // Attempt privilege escalation — must be ignored!
    });
    expect(guestARes.status).toBe(201);
    const guestABody = guestARes.body as SuccessEnvelope<AuthUserResponse, { token: string }>;
    expect(guestABody.data.role).toBe('guest');
    guestAUserId = guestABody.data.id;
    guestAToken = guestABody.meta?.token ?? '';
    expect(guestAToken.length).toBeGreaterThan(20);

    const guestBRes = await request(app).post('/api/auth/register').send({
      fullName: GUEST_B_NAME,
      email: GUEST_B_EMAIL,
      password: GUEST_B_PASSWORD,
    });
    expect(guestBRes.status).toBe(201);
    const guestBBody = guestBRes.body as SuccessEnvelope<AuthUserResponse, { token: string }>;
    expect(guestBBody.data.role).toBe('guest');
    guestBUserId = guestBBody.data.id;
    guestBToken = guestBBody.meta?.token ?? '';
    expect(guestBToken.length).toBeGreaterThan(20);
  });

  beforeEach(async () => {
    await assertConnectedToTestDb();
    await testPool.query('TRUNCATE TABLE bookings, rooms RESTART IDENTITY CASCADE');
    await testPool.query(
      'DELETE FROM users WHERE LOWER(email) NOT IN (LOWER($1), LOWER($2), LOWER($3))',
      [ADMIN_EMAIL, GUEST_A_EMAIL, GUEST_B_EMAIL],
    );
    rooms = await seedRooms();
  });

  afterAll(async () => {
    if (testPool) {
      await assertConnectedToTestDb();
      await testPool.query('TRUNCATE TABLE bookings, rooms, users RESTART IDENTITY CASCADE');
      await testPool.end();
    }
    if (appPoolToClose && appPoolToClose !== testPool) {
      await appPoolToClose.end();
    }
  });

  describe('1. Health check & security headers', () => {
    it('returns 200 with connected database status, helmet headers, and configured CORS origin', async () => {
      const res = await request(app).get('/api/health').set('Origin', TEST_ORIGIN);

      expect(res.status).toBe(200);
      expect(res.body).toEqual({
        data: {
          status: 'ok',
          database: 'connected',
        },
      });
      expect(res.headers['x-content-type-options']).toBe('nosniff');
      expect(res.headers['access-control-allow-origin']).toBe(TEST_ORIGIN);
    });
  });

  describe('2. Public rooms catalog, filters & PII hygiene', () => {
    it('returns only available rooms by default with zero customer PII', async () => {
      await createConfirmedBooking({
        roomId: rooms.deluxeId,
        customerName: 'Secret Guest Name',
        customerEmail: 'secret-guest@private-domain.example',
        checkInDate: futureDate(10),
        checkOutDate: futureDate(12),
      });

      const res = await request(app).get('/api/rooms');
      expect(res.status).toBe(200);
      const body = res.body as SuccessEnvelope<RoomResponse[], { count: number }>;

      expect(body.meta?.count).toBe(4);
      expect(body.data).toHaveLength(4);
      expect(body.data.every((room) => room.isAvailable)).toBe(true);
      expect(body.data.some((room) => room.id === rooms.unavailableId)).toBe(false);
      assertNoCustomerPii(body, ['Secret Guest Name', 'secret-guest@private-domain.example']);

      // Unauthenticated and guest callers cannot opt into unavailable rooms.
      const anonInclude = await request(app).get('/api/rooms?includeUnavailable=true');
      expect(anonInclude.status).toBe(200);
      expect((anonInclude.body as SuccessEnvelope<RoomResponse[]>).data).toHaveLength(4);

      const guestInclude = await request(app)
        .get('/api/rooms?includeUnavailable=true')
        .set('Authorization', `Bearer ${guestAToken}`);
      expect(guestInclude.status).toBe(200);
      expect((guestInclude.body as SuccessEnvelope<RoomResponse[]>).data).toHaveLength(4);

      // Admin callers CAN view unavailable rooms when explicitly requested.
      const adminInclude = await request(app)
        .get('/api/rooms?includeUnavailable=true')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(adminInclude.status).toBe(200);
      expect((adminInclude.body as SuccessEnvelope<RoomResponse[]>).data).toHaveLength(5);
    });

    it('filters rooms accurately by roomType, minPrice, maxPrice, guests, search, and date availability', async () => {
      const checkIn = futureDate(15);
      const checkOut = futureDate(18);

      // Book Deluxe room on [day+15, day+18) and cancel a booking on Suite for same dates.
      await createConfirmedBooking({
        roomId: rooms.deluxeId,
        checkInDate: checkIn,
        checkOutDate: checkOut,
      });
      const cancelledSuite = await createConfirmedBooking({
        roomId: rooms.suiteId,
        checkInDate: checkIn,
        checkOutDate: checkOut,
      });
      await request(app)
        .patch(`/api/bookings/${cancelledSuite.body.data.id}/cancel`)
        .set('X-Booking-Token', cancelledSuite.body.meta?.bookingToken ?? '');

      // Adjacent booking on Double [day+18, day+20) must NOT block [day+15, day+18).
      await createConfirmedBooking({
        roomId: rooms.doubleDecimalId,
        checkInDate: futureDate(18),
        checkOutDate: futureDate(20),
      });

      const byType = await request(app).get('/api/rooms?roomType=Suite');
      expect(byType.status).toBe(200);
      expect((byType.body as SuccessEnvelope<RoomResponse[]>).data.map((r) => r.id)).toEqual([
        rooms.suiteId,
      ]);

      const byPrice = await request(app).get('/api/rooms?minPrice=180&maxPrice=270');
      expect(byPrice.status).toBe(200);
      const priceIds = (byPrice.body as SuccessEnvelope<RoomResponse[]>).data.map((r) => r.id);
      expect(priceIds.sort((a, b) => a - b)).toEqual([rooms.deluxeId, rooms.doubleDecimalId]);

      const byGuests = await request(app).get('/api/rooms?guests=3');
      expect(byGuests.status).toBe(200);
      const guestIds = (byGuests.body as SuccessEnvelope<RoomResponse[]>).data.map((r) => r.id);
      expect(guestIds.sort((a, b) => a - b)).toEqual([rooms.deluxeId, rooms.suiteId]);

      const bySearch = await request(app).get('/api/rooms?search=garden');
      expect(bySearch.status).toBe(200);
      expect((bySearch.body as SuccessEnvelope<RoomResponse[]>).data.map((r) => r.id)).toEqual([
        rooms.doubleDecimalId,
      ]);

      const byDates = await request(app).get(`/api/rooms?checkIn=${checkIn}&checkOut=${checkOut}`);
      expect(byDates.status).toBe(200);
      const availableIds = (byDates.body as SuccessEnvelope<RoomResponse[]>).data.map((r) => r.id);
      expect(availableIds).not.toContain(rooms.deluxeId);
      expect(availableIds).not.toContain(rooms.unavailableId);
      expect(availableIds).toContain(rooms.suiteId);
      expect(availableIds).toContain(rooms.doubleDecimalId);
      expect(availableIds).toContain(rooms.singleId);
    });

    it('rejects partial single-date or invalid date availability query params with 400 VALIDATION_ERROR', async () => {
      const onlyCheckIn = await request(app).get(`/api/rooms?checkIn=${futureDate(5)}`);
      expect(onlyCheckIn.status).toBe(400);
      expect((onlyCheckIn.body as ErrorEnvelope).error.code).toBe('VALIDATION_ERROR');

      const onlyCheckOut = await request(app).get(`/api/rooms?checkOut=${futureDate(8)}`);
      expect(onlyCheckOut.status).toBe(400);
      expect((onlyCheckOut.body as ErrorEnvelope).error.code).toBe('VALIDATION_ERROR');

      const reversed = await request(app).get(
        `/api/rooms?checkIn=${futureDate(10)}&checkOut=${futureDate(9)}`,
      );
      expect(reversed.status).toBe(400);
      expect((reversed.body as ErrorEnvelope).error.code).toBe('VALIDATION_ERROR');

      const invalidDate = await request(app).get(
        `/api/rooms?checkIn=2026-02-31&checkOut=${futureDate(12)}`,
      );
      expect(invalidDate.status).toBe(400);
      expect((invalidDate.body as ErrorEnvelope).error.code).toBe('VALIDATION_ERROR');
    });

    it('returns non-PII bookedRanges only on GET /api/rooms/:id and excludes cancelled stays', async () => {
      const confirmedStart = futureDate(10);
      const confirmedEnd = futureDate(13);
      await createConfirmedBooking({
        roomId: rooms.deluxeId,
        customerName: 'Private Patron',
        customerEmail: 'private.patron@secret.example',
        specialRequests: 'Hypoallergenic pillows',
        checkInDate: confirmedStart,
        checkOutDate: confirmedEnd,
      });

      const cancelled = await createConfirmedBooking({
        roomId: rooms.deluxeId,
        checkInDate: futureDate(20),
        checkOutDate: futureDate(22),
      });
      await request(app)
        .patch(`/api/bookings/${cancelled.body.data.id}/cancel`)
        .set('X-Booking-Token', cancelled.body.meta?.bookingToken ?? '');

      const res = await request(app).get(`/api/rooms/${rooms.deluxeId}`);
      expect(res.status).toBe(200);
      const body = res.body as SuccessEnvelope<RoomDetailResponse>;

      expect(body.data.id).toBe(rooms.deluxeId);
      expect(body.data.bookedRanges).toEqual([
        { checkInDate: confirmedStart, checkOutDate: confirmedEnd },
      ]);
      for (const range of body.data.bookedRanges) {
        expect(Object.keys(range).sort()).toEqual(['checkInDate', 'checkOutDate']);
      }
      assertNoCustomerPii(body, [
        'Private Patron',
        'private.patron@secret.example',
        'Hypoallergenic pillows',
        cancelled.body.data.referenceCode,
      ]);

      const missing = await request(app).get('/api/rooms/999999');
      expect(missing.status).toBe(404);
      expect((missing.body as ErrorEnvelope).error.code).toBe('NOT_FOUND');
    });
  });

  describe('3. Booking creation, validation & server-side pricing', () => {
    it('creates a confirmed booking with AGH reference code, bookingToken, and exact server total', async () => {
      const checkInDate = futureDate(10);
      const checkOutDate = futureDate(14);
      const res = await createConfirmedBooking({
        roomId: rooms.deluxeId,
        customerName: 'Julian Mercer',
        customerEmail: 'julian.mercer@example.com',
        checkInDate,
        checkOutDate,
        guests: 2,
        specialRequests: 'High floor please',
      });

      expect(res.status).toBe(201);
      const { data, meta } = res.body;

      expect(data.referenceCode).toMatch(REFERENCE_CODE_REGEX);
      expect(data.roomId).toBe(rooms.deluxeId);
      expect(data.roomName).toBe('Brass Terrace Deluxe');
      expect(data.roomType).toBe('Deluxe');
      expect(data.roomImageUrl).toBe('/images/room-deluxe-terrace.png');
      expect(data.customerName).toBe('Julian Mercer');
      expect(data.customerEmail).toBe('julian.mercer@example.com');
      expect(data.checkInDate).toBe(checkInDate);
      expect(data.checkOutDate).toBe(checkOutDate);
      expect(data.guests).toBe(2);
      expect(data.nights).toBe(4);
      expect(data.pricePerNightSnapshot).toBe(259);
      expect(data.totalAmount).toBe(1036);
      expect(data.status).toBe('confirmed');
      expect(data.specialRequests).toBe('High floor please');
      expect(meta?.bookingToken.split('.')).toHaveLength(3);
    });

    it('rejects invalid dates, invalid emails, capacity overflow, missing rooms, and unavailable rooms', async () => {
      const basePayload = {
        roomId: rooms.singleId,
        customerName: 'Validation Tester',
        customerEmail: 'valid@example.com',
        checkInDate: futureDate(5),
        checkOutDate: futureDate(7),
        guests: 1,
      };

      const invalidCalendar = await request(app)
        .post('/api/bookings')
        .send({ ...basePayload, checkInDate: '2026-02-31', checkOutDate: futureDate(10) });
      expect(invalidCalendar.status).toBe(400);
      expect((invalidCalendar.body as ErrorEnvelope).error.code).toBe('VALIDATION_ERROR');

      const pastCheckIn = await request(app)
        .post('/api/bookings')
        .send({ ...basePayload, checkInDate: pastDate(2), checkOutDate: futureDate(2) });
      expect(pastCheckIn.status).toBe(400);
      expect((pastCheckIn.body as ErrorEnvelope).error.code).toBe('VALIDATION_ERROR');

      const sameDay = await request(app)
        .post('/api/bookings')
        .send({ ...basePayload, checkInDate: futureDate(5), checkOutDate: futureDate(5) });
      expect(sameDay.status).toBe(400);
      expect((sameDay.body as ErrorEnvelope).error.code).toBe('VALIDATION_ERROR');

      const inverted = await request(app)
        .post('/api/bookings')
        .send({ ...basePayload, checkInDate: futureDate(8), checkOutDate: futureDate(5) });
      expect(inverted.status).toBe(400);
      expect((inverted.body as ErrorEnvelope).error.code).toBe('VALIDATION_ERROR');

      const tooLong = await request(app)
        .post('/api/bookings')
        .send({ ...basePayload, checkInDate: futureDate(5), checkOutDate: futureDate(36) });
      expect(tooLong.status).toBe(400);
      expect((tooLong.body as ErrorEnvelope).error.code).toBe('VALIDATION_ERROR');

      const invalidEmail = await request(app)
        .post('/api/bookings')
        .send({ ...basePayload, customerEmail: 'not-an-email' });
      expect(invalidEmail.status).toBe(400);
      expect((invalidEmail.body as ErrorEnvelope).error.code).toBe('VALIDATION_ERROR');

      const overCapacity = await request(app)
        .post('/api/bookings')
        .send({ ...basePayload, roomId: rooms.singleId, guests: 2 });
      expect(overCapacity.status).toBe(400);
      expect((overCapacity.body as ErrorEnvelope).error.code).toBe('CAPACITY_EXCEEDED');

      const missingRoom = await request(app)
        .post('/api/bookings')
        .send({ ...basePayload, roomId: 999999 });
      expect(missingRoom.status).toBe(404);
      expect((missingRoom.body as ErrorEnvelope).error.code).toBe('NOT_FOUND');

      const unavailableRoom = await request(app)
        .post('/api/bookings')
        .send({ ...basePayload, roomId: rooms.unavailableId });
      expect(unavailableRoom.status).toBe(409);
      expect((unavailableRoom.body as ErrorEnvelope).error.code).toBe('ROOM_UNAVAILABLE');

      const int4RoomParam = await request(app).get('/api/rooms/2147483648');
      expect(int4RoomParam.status).toBe(400);
      expect((int4RoomParam.body as ErrorEnvelope).error.code).toBe('VALIDATION_ERROR');

      const int4RoomIdBody = await request(app)
        .post('/api/bookings')
        .send({ ...basePayload, roomId: 9999999999 });
      expect(int4RoomIdBody.status).toBe(400);
      expect((int4RoomIdBody.body as ErrorEnvelope).error.code).toBe('VALIDATION_ERROR');

      const booleanGuests = await request(app)
        .post('/api/bookings')
        .send({ ...basePayload, guests: true });
      expect(booleanGuests.status).toBe(400);
      expect((booleanGuests.body as ErrorEnvelope).error.code).toBe('VALIDATION_ERROR');
    });

    it('ignores spoofed client pricing/status fields and persists server-calculated totals in PostgreSQL', async () => {
      const checkInDate = futureDate(7);
      const checkOutDate = futureDate(10);

      const res = await request(app).post('/api/bookings').send({
        roomId: rooms.doubleDecimalId, // $199.50/night * 3 = $598.50
        customerName: 'Price Integrity Check',
        customerEmail: 'integrity@example.com',
        checkInDate,
        checkOutDate,
        guests: 2,
        nights: 1,
        pricePerNight: 1,
        pricePerNightSnapshot: 1,
        totalAmount: 1,
        status: 'cancelled',
      });

      expect(res.status).toBe(201);
      const body = res.body as SuccessEnvelope<BookingResponse>;
      expect(body.data.nights).toBe(3);
      expect(body.data.pricePerNightSnapshot).toBe(199.5);
      expect(body.data.totalAmount).toBe(598.5);
      expect(body.data.status).toBe('confirmed');

      const dbRes = await testPool.query<DbBookingRow>(
        `SELECT id, reference_code, room_id, user_id, customer_name, customer_email,
                check_in_date::text, check_out_date::text, guests, nights,
                price_per_night_snapshot::text, total_amount::text, status, special_requests
         FROM bookings
         WHERE id = $1`,
        [body.data.id],
      );

      expect(dbRes.rows).toHaveLength(1);
      const row = dbRes.rows[0];
      expect(row.reference_code).toBe(body.data.referenceCode);
      expect(row.room_id).toBe(rooms.doubleDecimalId);
      expect(row.user_id).toBeNull();
      expect(row.check_in_date).toBe(checkInDate);
      expect(row.check_out_date).toBe(checkOutDate);
      expect(row.nights).toBe(3);
      expect(Number(row.price_per_night_snapshot)).toBe(199.5);
      expect(Number(row.total_amount)).toBe(598.5);
      expect(row.status).toBe('confirmed');
    });
  });

  describe('4. Overlap prevention, concurrency & half-open [) ranges', () => {
    it('rejects partial start, partial end, contained, exact, and encompassing overlaps with 409 BOOKING_CONFLICT', async () => {
      const seed = await createConfirmedBooking({
        roomId: rooms.suiteId,
        checkInDate: futureDate(10),
        checkOutDate: futureDate(15),
      });
      expect(seed.status).toBe(201);

      const overlappingRanges: Array<[string, number, number]> = [
        ['partial start overlap', 8, 12],
        ['partial end overlap', 13, 17],
        ['contained range', 11, 14],
        ['exact same range', 10, 15],
        ['encompassing range', 9, 16],
      ];

      for (const [label, startOffset, endOffset] of overlappingRanges) {
        const res = await request(app).post('/api/bookings').send({
          roomId: rooms.suiteId,
          customerName: `Overlap ${label}`,
          customerEmail: `overlap-${startOffset}-${endOffset}@example.com`,
          checkInDate: futureDate(startOffset),
          checkOutDate: futureDate(endOffset),
          guests: 2,
        });
        expect(res.status, label).toBe(409);
        expect((res.body as ErrorEnvelope).error.code, label).toBe('BOOKING_CONFLICT');
      }

      // Direct SQL insert must also fail with PostgreSQL SQLSTATE 23P01 (exclusion_violation).
      let caughtError: unknown = null;
      try {
        await testPool.query(
          `INSERT INTO bookings (
             reference_code, room_id, customer_name, customer_email,
             check_in_date, check_out_date, guests, price_per_night_snapshot, total_amount, status
           ) VALUES ($1, $2, $3, $4, $5, $6, 2, 429.00, 858.00, 'confirmed')`,
          [
            'AGH-2026-SQLTST',
            rooms.suiteId,
            'Direct SQL Attempt',
            'direct-sql@example.com',
            futureDate(12),
            futureDate(14),
          ],
        );
      } catch (err) {
        caughtError = err;
      }
      expect(isPgErrorWithCode(caughtError, '23P01')).toBe(true);
    });

    it('handles 5 simultaneous booking attempts atomically: exactly 1 succeeds (201) and 4 conflict (409)', async () => {
      const checkInDate = futureDate(25);
      const checkOutDate = futureDate(28);

      const responses = await Promise.all(
        Array.from({ length: 5 }, (_, idx) =>
          request(app).post('/api/bookings').send({
            roomId: rooms.deluxeId,
            customerName: `Race Guest ${idx + 1}`,
            customerEmail: `race-${idx + 1}@example.com`,
            checkInDate,
            checkOutDate,
            guests: 2,
          }),
        ),
      );

      const sortedStatuses = responses.map((r) => r.status).sort((a, b) => a - b);
      expect(sortedStatuses).toEqual([201, 409, 409, 409, 409]);

      const conflicts = responses.filter((r) => r.status === 409);
      for (const conflict of conflicts) {
        expect((conflict.body as ErrorEnvelope).error.code).toBe('BOOKING_CONFLICT');
      }

      const countRes = await testPool.query<{ cnt: string }>(
        `SELECT COUNT(*)::text AS cnt
         FROM bookings
         WHERE room_id = $1 AND status = 'confirmed' AND check_in_date = $2 AND check_out_date = $3`,
        [rooms.deluxeId, checkInDate, checkOutDate],
      );
      expect(Number(countRes.rows[0]?.cnt)).toBe(1);
    });

    it('allows back-to-back same-day checkout/check-in bookings in both orders', async () => {
      const first = await createConfirmedBooking({
        roomId: rooms.deluxeId,
        checkInDate: futureDate(10),
        checkOutDate: futureDate(12),
      });
      const second = await createConfirmedBooking({
        roomId: rooms.deluxeId,
        checkInDate: futureDate(12),
        checkOutDate: futureDate(14),
      });
      expect(first.status).toBe(201);
      expect(second.status).toBe(201);

      const laterFirst = await createConfirmedBooking({
        roomId: rooms.deluxeId,
        checkInDate: futureDate(20),
        checkOutDate: futureDate(22),
      });
      const earlierAdjacent = await createConfirmedBooking({
        roomId: rooms.deluxeId,
        checkInDate: futureDate(18),
        checkOutDate: futureDate(20),
      });
      expect(laterFirst.status).toBe(201);
      expect(earlierAdjacent.status).toBe(201);
    });
  });

  describe('5. Cancellation, rebooking & DB persistence', () => {
    it('cancels with X-Booking-Token, rejects double-cancel with 409 ALREADY_CANCELLED, and allows rebooking', async () => {
      const checkInDate = futureDate(14);
      const checkOutDate = futureDate(17);

      const created = await createConfirmedBooking({
        roomId: rooms.deluxeId,
        checkInDate,
        checkOutDate,
      });
      expect(created.status).toBe(201);
      const bookingId = created.body.data.id;
      const bookingRef = created.body.data.referenceCode;
      const bookingToken = created.body.meta?.bookingToken ?? '';

      const cancelRes = await request(app)
        .patch(`/api/bookings/${bookingId}/cancel`)
        .set('X-Booking-Token', bookingToken);
      expect(cancelRes.status).toBe(200);
      expect((cancelRes.body as SuccessEnvelope<BookingResponse>).data.status).toBe('cancelled');

      const dbStatus = await testPool.query<{ status: BookingStatus }>(
        'SELECT status FROM bookings WHERE id = $1',
        [bookingId],
      );
      expect(dbStatus.rows[0]?.status).toBe('cancelled');

      const doubleCancel = await request(app)
        .patch(`/api/bookings/${bookingRef}/cancel`)
        .set('X-Booking-Token', bookingToken);
      expect(doubleCancel.status).toBe(409);
      expect((doubleCancel.body as ErrorEnvelope).error.code).toBe('ALREADY_CANCELLED');

      const rebook = await createConfirmedBooking({
        roomId: rooms.deluxeId,
        customerName: 'New Guest Rebook',
        customerEmail: 'rebook@example.com',
        checkInDate,
        checkOutDate,
      });
      expect(rebook.status).toBe(201);
      expect(rebook.body.data.status).toBe('confirmed');
    });
  });

  describe('6. Auth, booking lookup, RBAC & admin management', () => {
    it('enforces auth on /api/auth/me, duplicate registration emails, and invalid credentials', async () => {
      const unauthMe = await request(app).get('/api/auth/me');
      expect(unauthMe.status).toBe(401);
      expect((unauthMe.body as ErrorEnvelope).error.code).toBe('UNAUTHORIZED');

      const guestMe = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${guestAToken}`);
      expect(guestMe.status).toBe(200);
      expect(guestMe.headers['cache-control']).toBe('no-store');
      expect((guestMe.body as SuccessEnvelope<AuthUserResponse>).data.email.toLowerCase()).toBe(
        GUEST_A_EMAIL.toLowerCase(),
      );

      // Verify non-secret session hint cookie is set on login and cleared on logout.
      const goodLogin = await request(app).post('/api/auth/login').send({
        email: GUEST_A_EMAIL,
        password: GUEST_A_PASSWORD,
      });
      expect(goodLogin.status).toBe(200);
      const loginCookies = ([] as string[]).concat(goodLogin.headers['set-cookie'] ?? []);
      expect(loginCookies.some((c) => c.startsWith('agh_session=') && c.includes('HttpOnly'))).toBe(
        true,
      );
      expect(
        loginCookies.some((c) => c.startsWith('agh_has_session=1') && !c.includes('HttpOnly')),
      ).toBe(true);

      const logoutRes = await request(app).post('/api/auth/logout');
      expect(logoutRes.status).toBe(200);
      const logoutCookies = ([] as string[]).concat(logoutRes.headers['set-cookie'] ?? []);
      expect(logoutCookies.some((c) => c.startsWith('agh_has_session=;'))).toBe(true);

      const dupEmail = await request(app).post('/api/auth/register').send({
        fullName: 'Duplicate User',
        email: GUEST_A_EMAIL.toUpperCase(),
        password: GUEST_A_PASSWORD,
      });
      expect(dupEmail.status).toBe(409);
      expect((dupEmail.body as ErrorEnvelope).error.code).toBe('EMAIL_EXISTS');

      const badLogin = await request(app).post('/api/auth/login').send({
        email: GUEST_A_EMAIL,
        password: 'DefinitelyWrongPassword123!',
      });
      expect(badLogin.status).toBe(401);
      expect((badLogin.body as ErrorEnvelope).error.code).toBe('UNAUTHORIZED');
    });

    it('protects GET /api/bookings, /mine, /:idOrRef, /cancel, and supports case-insensitive lookup', async () => {
      const bookingA = await createConfirmedBooking({
        roomId: rooms.deluxeId,
        customerName: GUEST_A_NAME,
        customerEmail: GUEST_A_EMAIL,
        checkInDate: futureDate(6),
        checkOutDate: futureDate(8),
        bearerToken: guestAToken,
      });
      const bookingB = await createConfirmedBooking({
        roomId: rooms.suiteId,
        customerName: GUEST_B_NAME,
        customerEmail: GUEST_B_EMAIL,
        checkInDate: futureDate(6),
        checkOutDate: futureDate(9),
        bearerToken: guestBToken,
      });

      const tokenA = bookingA.body.meta?.bookingToken ?? '';
      const tokenB = bookingB.body.meta?.bookingToken ?? '';
      const idA = bookingA.body.data.id;
      const refA = bookingA.body.data.referenceCode;

      // Verify user_id persisted for authenticated bookings.
      const ownerDb = await testPool.query<{ user_id: number | null }>(
        'SELECT user_id FROM bookings WHERE id = ANY($1::int[]) ORDER BY id ASC',
        [[idA, bookingB.body.data.id]],
      );
      expect(ownerDb.rows.map((r) => r.user_id)).toEqual([guestAUserId, guestBUserId]);

      // GET /api/bookings -> 401 unauth, 403 guest, 200 admin.
      const unauthList = await request(app).get('/api/bookings');
      expect(unauthList.status).toBe(401);
      expect((unauthList.body as ErrorEnvelope).error.code).toBe('UNAUTHORIZED');

      const guestList = await request(app)
        .get('/api/bookings')
        .set('Authorization', `Bearer ${guestAToken}`);
      expect(guestList.status).toBe(403);
      expect((guestList.body as ErrorEnvelope).error.code).toBe('FORBIDDEN');

      const adminList = await request(app)
        .get('/api/bookings')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(adminList.status).toBe(200);
      const adminListBody = adminList.body as SuccessEnvelope<BookingResponse[], { count: number }>;
      expect(adminListBody.meta?.count).toBe(2);
      expect(adminListBody.data).toHaveLength(2);
      expect(adminListBody.data.some((b) => b.customerEmail === GUEST_A_EMAIL)).toBe(true);
      expect(adminListBody.data.some((b) => b.referenceCode === refA)).toBe(true);

      // GET /api/bookings/mine -> 401 unauth, only caller's bookings when authenticated.
      const unauthMine = await request(app).get('/api/bookings/mine');
      expect(unauthMine.status).toBe(401);

      const guestAMine = await request(app)
        .get('/api/bookings/mine')
        .set('Authorization', `Bearer ${guestAToken}`);
      expect(guestAMine.status).toBe(200);
      expect((guestAMine.body as SuccessEnvelope<BookingResponse[]>).data.map((b) => b.id)).toEqual(
        [idA],
      );

      // Unauthenticated GET and cancel on specific booking -> 401.
      expect((await request(app).get(`/api/bookings/${idA}`)).status).toBe(401);
      expect((await request(app).get(`/api/bookings/${refA}`)).status).toBe(401);
      expect((await request(app).patch(`/api/bookings/${idA}/cancel`)).status).toBe(401);

      // Wrong X-Booking-Token -> 403.
      const wrongTokenGet = await request(app)
        .get(`/api/bookings/${idA}`)
        .set('X-Booking-Token', tokenB);
      expect(wrongTokenGet.status).toBe(403);
      expect((wrongTokenGet.body as ErrorEnvelope).error.code).toBe('FORBIDDEN');

      const wrongTokenCancel = await request(app)
        .patch(`/api/bookings/${idA}/cancel`)
        .set('X-Booking-Token', tokenB);
      expect(wrongTokenCancel.status).toBe(403);
      expect((wrongTokenCancel.body as ErrorEnvelope).error.code).toBe('FORBIDDEN');

      // Different authenticated guest -> 403.
      const otherGuestGet = await request(app)
        .get(`/api/bookings/${refA}`)
        .set('Authorization', `Bearer ${guestBToken}`);
      expect(otherGuestGet.status).toBe(403);

      const otherGuestCancel = await request(app)
        .patch(`/api/bookings/${refA}/cancel`)
        .set('Authorization', `Bearer ${guestBToken}`);
      expect(otherGuestCancel.status).toBe(403);

      // Valid X-Booking-Token, owner, and admin can read booking.
      const tokenGet = await request(app)
        .get(`/api/bookings/${refA}`)
        .set('X-Booking-Token', tokenA);
      expect(tokenGet.status).toBe(200);
      const ownerGet = await request(app)
        .get(`/api/bookings/${idA}`)
        .set('Authorization', `Bearer ${guestAToken}`);
      expect(ownerGet.status).toBe(200);
      const adminGet = await request(app)
        .get(`/api/bookings/${idA}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(adminGet.status).toBe(200);

      // Authenticated owner CAN cancel their own booking via session auth.
      const ownerCancel = await request(app)
        .patch(`/api/bookings/${idA}/cancel`)
        .set('Authorization', `Bearer ${guestAToken}`);
      expect(ownerCancel.status).toBe(200);
      expect((ownerCancel.body as SuccessEnvelope<BookingResponse>).data.status).toBe('cancelled');

      // Lookup requires exact referenceCode + matching case-insensitive customerEmail.
      const lookupWrongEmail = await request(app).post('/api/bookings/lookup').send({
        referenceCode: refA,
        customerEmail: GUEST_B_EMAIL,
      });
      expect(lookupWrongEmail.status).toBe(404);
      expect((lookupWrongEmail.body as ErrorEnvelope).error.code).toBe('NOT_FOUND');

      const lookupOk = await request(app).post('/api/bookings/lookup').send({
        referenceCode: refA,
        customerEmail: GUEST_A_EMAIL.toUpperCase(),
      });
      expect(lookupOk.status).toBe(200);
      const lookupBody = lookupOk.body as SuccessEnvelope<BookingResponse, { bookingToken: string }>;
      expect(lookupBody.data.id).toBe(idA);
      expect(lookupBody.meta?.bookingToken.split('.')).toHaveLength(3);
    });

    it('prevents unverified email takeover of anonymous bookings (user_id ownership only)', async () => {
      const targetEmail = 'anonymous-guest@aurelia-test.local';
      const anonBooking = await createConfirmedBooking({
        roomId: rooms.singleId,
        customerName: 'Anonymous Patron',
        customerEmail: targetEmail,
        checkInDate: futureDate(12),
        checkOutDate: futureDate(14),
        guests: 1,
      });
      expect(anonBooking.status).toBe(201);
      const anonId = anonBooking.body.data.id;
      const anonRef = anonBooking.body.data.referenceCode;
      const anonToken = anonBooking.body.meta?.bookingToken ?? '';

      // A different user registers using the same email address without verification.
      const hijackReg = await request(app).post('/api/auth/register').send({
        fullName: 'Unverified Email Claimant',
        email: targetEmail.toUpperCase(),
        password: `QaHijack!${randomBytes(12).toString('hex')}`,
      });
      expect(hijackReg.status).toBe(201);
      const hijackToken =
        (hijackReg.body as SuccessEnvelope<AuthUserResponse, { token: string }>).meta?.token ?? '';
      expect(hijackToken.length).toBeGreaterThan(20);

      // Must NOT appear in /mine and must return 403 on read and cancel by both ID and referenceCode.
      const hijackMine = await request(app)
        .get('/api/bookings/mine')
        .set('Authorization', `Bearer ${hijackToken}`);
      expect(hijackMine.status).toBe(200);
      expect((hijackMine.body as SuccessEnvelope<BookingResponse[]>).data).toHaveLength(0);

      for (const idOrRef of [String(anonId), anonRef]) {
        const readRes = await request(app)
          .get(`/api/bookings/${idOrRef}`)
          .set('Authorization', `Bearer ${hijackToken}`);
        expect(readRes.status).toBe(403);
        expect((readRes.body as ErrorEnvelope).error.code).toBe('FORBIDDEN');

        const cancelRes = await request(app)
          .patch(`/api/bookings/${idOrRef}/cancel`)
          .set('Authorization', `Bearer ${hijackToken}`);
        expect(cancelRes.status).toBe(403);
        expect((cancelRes.body as ErrorEnvelope).error.code).toBe('FORBIDDEN');
      }

      // Legitimate anonymous guest can still view and cancel with scoped X-Booking-Token.
      const legitRead = await request(app)
        .get(`/api/bookings/${anonRef}`)
        .set('X-Booking-Token', anonToken);
      expect(legitRead.status).toBe(200);
      const legitCancel = await request(app)
        .patch(`/api/bookings/${anonRef}/cancel`)
        .set('X-Booking-Token', anonToken);
      expect(legitCancel.status).toBe(200);
      expect((legitCancel.body as SuccessEnvelope<BookingResponse>).data.status).toBe('cancelled');
    });

    it('restricts room CRUD and admin stats to admins and prevents deleting rooms with bookings', async () => {
      const newRoomPayload = {
        name: 'Penthouse Conservatory',
        roomType: 'Suite',
        pricePerNight: 590,
        description: 'Glass-roofed penthouse conservatory overlooking the boulevard.',
        imageUrl: '/images/room-suite-aurelia.png',
        maxGuests: 4,
        amenities: ['King Bed', 'Conservatory', 'Private Bar'],
        isAvailable: true,
      };

      // Guest forbidden on all admin mutations & stats.
      expect(
        (
          await request(app)
            .post('/api/rooms')
            .set('Authorization', `Bearer ${guestAToken}`)
            .send(newRoomPayload)
        ).status,
      ).toBe(403);
      expect(
        (
          await request(app)
            .patch(`/api/rooms/${rooms.deluxeId}`)
            .set('Authorization', `Bearer ${guestAToken}`)
            .send({ pricePerNight: 999 })
        ).status,
      ).toBe(403);
      expect(
        (
          await request(app)
            .delete(`/api/rooms/${rooms.singleId}`)
            .set('Authorization', `Bearer ${guestAToken}`)
        ).status,
      ).toBe(403);
      expect(
        (
          await request(app)
            .get('/api/admin/stats')
            .set('Authorization', `Bearer ${guestAToken}`)
        ).status,
      ).toBe(403);

      // Admin CRUD works.
      const createdRoom = await request(app)
        .post('/api/rooms')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(newRoomPayload);
      expect(createdRoom.status).toBe(201);
      const createdRoomId = (createdRoom.body as SuccessEnvelope<RoomResponse>).data.id;

      const updatedRoom = await request(app)
        .patch(`/api/rooms/${createdRoomId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ pricePerNight: 620, isAvailable: false });
      expect(updatedRoom.status).toBe(200);
      expect((updatedRoom.body as SuccessEnvelope<RoomResponse>).data.pricePerNight).toBe(620);
      expect((updatedRoom.body as SuccessEnvelope<RoomResponse>).data.isAvailable).toBe(false);

      // Admin stats reflect live DB aggregates.
      const confirmed = await createConfirmedBooking({
        roomId: rooms.deluxeId, // 259 * 2 = 518
        checkInDate: futureDate(10),
        checkOutDate: futureDate(12),
      });
      const toCancel = await createConfirmedBooking({
        roomId: rooms.suiteId, // 429 * 1 = 429 (cancelled -> excluded from revenue)
        checkInDate: futureDate(10),
        checkOutDate: futureDate(11),
      });
      await request(app)
        .patch(`/api/bookings/${toCancel.body.data.id}/cancel`)
        .set('Authorization', `Bearer ${adminToken}`);

      const statsRes = await request(app)
        .get('/api/admin/stats')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(statsRes.status).toBe(200);
      const stats = (statsRes.body as SuccessEnvelope<AdminStatsResponse>).data;
      expect(stats.totalRooms).toBe(6);
      expect(stats.availableRooms).toBe(4);
      expect(stats.totalBookings).toBe(2);
      expect(stats.confirmedBookings).toBe(1);
      expect(stats.cancelledBookings).toBe(1);
      expect(stats.totalRevenue).toBe(518);
      expect(confirmed.body.data.totalAmount).toBe(518);

      // Deleting a room referenced by bookings -> 409 ROOM_HAS_BOOKINGS.
      const blockedDelete = await request(app)
        .delete(`/api/rooms/${rooms.deluxeId}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(blockedDelete.status).toBe(409);
      expect((blockedDelete.body as ErrorEnvelope).error.code).toBe('ROOM_HAS_BOOKINGS');

      // Deleting an unbooked room succeeds -> 200.
      const okDelete = await request(app)
        .delete(`/api/rooms/${createdRoomId}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(okDelete.status).toBe(200);
    });
  });

  describe('7. Phase 5 security & validation regressions', () => {
    it('returns 400 VALIDATION_ERROR for null bytes (PG 22021), query arrays, and oversized price bounds', async () => {
      const nullSearch = await request(app).get('/api/rooms?search=a%00b');
      expect(nullSearch.status).toBe(400);
      expect((nullSearch.body as ErrorEnvelope).error.code).toBe('VALIDATION_ERROR');

      const nullBookingName = await request(app).post('/api/bookings').send({
        roomId: rooms.deluxeId,
        customerName: 'Al\u0000ice',
        customerEmail: 'alice@example.com',
        checkInDate: futureDate(10),
        checkOutDate: futureDate(12),
        guests: 1,
      });
      expect(nullBookingName.status).toBe(400);
      expect((nullBookingName.body as ErrorEnvelope).error.code).toBe('VALIDATION_ERROR');

      const minPriceArray = await request(app).get('/api/rooms?minPrice[]=50');
      expect(minPriceArray.status).toBe(400);
      expect((minPriceArray.body as ErrorEnvelope).error.code).toBe('VALIDATION_ERROR');

      const guestsArray = await request(app).get('/api/rooms?guests[]=2');
      expect(guestsArray.status).toBe(400);
      expect((guestsArray.body as ErrorEnvelope).error.code).toBe('VALIDATION_ERROR');

      const minPriceTooLarge = await request(app).get('/api/rooms?minPrice=100000000');
      expect(minPriceTooLarge.status).toBe(400);
      expect((minPriceTooLarge.body as ErrorEnvelope).error.code).toBe('VALIDATION_ERROR');

      const maxPriceTooLarge = await request(app).get('/api/rooms?maxPrice=999999999');
      expect(maxPriceTooLarge.status).toBe(400);
      expect((maxPriceTooLarge.body as ErrorEnvelope).error.code).toBe('VALIDATION_ERROR');
    });

    it('rejects bcrypt >72-byte UTF-8 passwords on register and login with 400 VALIDATION_ERROR', async () => {
      const ascii73 = 'a'.repeat(73);
      const multibyte73 = '€'.repeat(25); // 25 * 3 UTF-8 bytes = 75 bytes (>72)

      for (const password of [ascii73, multibyte73]) {
        const regRes = await request(app).post('/api/auth/register').send({
          fullName: 'Long Password Test',
          email: 'longpw@aurelia-test.local',
          password,
        });
        expect(regRes.status).toBe(400);
        expect((regRes.body as ErrorEnvelope).error.code).toBe('VALIDATION_ERROR');

        const loginRes = await request(app).post('/api/auth/login').send({
          email: GUEST_A_EMAIL,
          password,
        });
        expect(loginRes.status).toBe(400);
        expect((loginRes.body as ErrorEnvelope).error.code).toBe('VALIDATION_ERROR');
      }
    });

    it('rejects expired JWTs, tampered JWTs, and cross-purpose session/booking tokens with 401', async () => {
      const created = await createConfirmedBooking({
        roomId: rooms.deluxeId,
        checkInDate: futureDate(11),
        checkOutDate: futureDate(13),
      });
      expect(created.status).toBe(201);
      const bookingId = created.body.data.id;
      const bookingToken = created.body.meta?.bookingToken ?? '';

      const expiredJwt = jwt.sign(
        {
          sub: String(guestAUserId),
          email: GUEST_A_EMAIL,
          fullName: GUEST_A_NAME,
          role: 'guest',
          typ: 'session',
          exp: Math.floor(Date.now() / 1000) - 60,
        },
        process.env.JWT_SECRET!,
      );
      const expiredRes = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${expiredJwt}`);
      expect(expiredRes.status).toBe(401);

      const tamperedJwt = `${guestAToken.slice(0, -2)}${guestAToken.endsWith('aa') ? 'bb' : 'aa'}`;
      const tamperedRes = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${tamperedJwt}`);
      expect(tamperedRes.status).toBe(401);

      const bookingAsSession = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${bookingToken}`);
      expect(bookingAsSession.status).toBe(401);

      const sessionAsBooking = await request(app)
        .get(`/api/bookings/${bookingId}`)
        .set('X-Booking-Token', guestAToken);
      expect(sessionAsBooking.status).toBe(401);
    });

    it('rejects oversized JSON (413), malformed JSON (400), unsafe imageUrl schemes (400), and computes exact cent totals', async () => {
      const oversized = await request(app)
        .post('/api/bookings')
        .set('Content-Type', 'application/json')
        .send(JSON.stringify({ specialRequests: 'x'.repeat(120 * 1024) }));
      expect(oversized.status).toBe(413);

      const malformed = await request(app)
        .post('/api/bookings')
        .set('Content-Type', 'application/json')
        .send('{"roomId": 1,');
      expect(malformed.status).toBe(400);

      for (const badUrl of [
        'javascript:alert(1)',
        'data:image/png;base64,iVBORw0KGgo=',
        '//evil.example/a.png',
        '/images/room\nfoo.png',
        '/images\\room.png',
      ]) {
        const res = await request(app)
          .post('/api/rooms')
          .set('Authorization', `Bearer ${adminToken}`)
          .send({
            name: 'Unsafe Image Test',
            roomType: 'Single',
            pricePerNight: 150,
            description: 'Testing image URL validation rules safely.',
            imageUrl: badUrl,
            maxGuests: 1,
            amenities: ['Wi-Fi'],
            isAvailable: true,
          });
        expect(res.status, badUrl).toBe(400);
        expect((res.body as ErrorEnvelope).error.code, badUrl).toBe('VALIDATION_ERROR');
      }

      const centRoom = await request(app)
        .post('/api/rooms')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Precision Rate Room',
          roomType: 'Double',
          pricePerNight: 199.99,
          description: 'Verifying exact integer-cent arithmetic on decimal room rates.',
          imageUrl: '/images/room-double-classic.png',
          maxGuests: 2,
          amenities: ['Wi-Fi'],
          isAvailable: true,
        });
      expect(centRoom.status).toBe(201);
      const centRoomId = (centRoom.body as SuccessEnvelope<RoomResponse>).data.id;

      const centBooking = await createConfirmedBooking({
        roomId: centRoomId,
        checkInDate: futureDate(10),
        checkOutDate: futureDate(13),
        guests: 2,
      });
      expect(centBooking.status).toBe(201);
      expect(centBooking.body.data.nights).toBe(3);
      expect(centBooking.body.data.pricePerNightSnapshot).toBe(199.99);
      expect(centBooking.body.data.totalAmount).toBe(599.97);
    });
  });

  describe('8. Phase 7 lifecycle, auth sessions, admin APIs, audit logs & OpenAPI', () => {
    it('supports refresh rotation, session revocation on logout, profile update, and password change', async () => {
      const email = 'lifecycle-guest@aurelia-test.local';
      const initialPw = `LifePass!${randomBytes(8).toString('hex')}`;
      const newPw = `NewLifePass!${randomBytes(8).toString('hex')}`;

      const agent = request.agent(app);
      const reg = await agent.post('/api/auth/register').send({
        fullName: 'Lifecycle Guest',
        email,
        password: initialPw,
        phone: '+41 22 555 0101',
      });
      expect(reg.status).toBe(201);
      expect(reg.headers['x-request-id']).toBeTruthy();
      const firstAccess = (reg.body as SuccessEnvelope<AuthUserResponse, { token: string }>).meta?.token ?? '';

      const setCookies1 = ([] as string[]).concat(reg.headers['set-cookie'] ?? []);
      const refreshCookie1 = setCookies1.find((c) => c.startsWith('agh_refresh='))?.split(';')[0]?.split('=')[1] ?? '';
      expect(refreshCookie1.length).toBeGreaterThan(32);

      // Refresh rotates token; old refresh token must fail immediately
      const refreshed = await request(app)
        .post('/api/auth/refresh')
        .send({ refreshToken: refreshCookie1 });
      expect(refreshed.status).toBe(200);
      const reused = await request(app)
        .post('/api/auth/refresh')
        .send({ refreshToken: refreshCookie1 });
      expect(reused.status).toBe(401);

      // Profile update persists
      const patched = await request(app)
        .patch('/api/auth/profile')
        .set('Authorization', `Bearer ${firstAccess}`)
        .send({ fullName: 'Lifecycle Updated', phone: '+41 22 555 0199' });
      expect(patched.status).toBe(200);
      expect((patched.body as SuccessEnvelope<AuthUserResponse & { phone: string | null }>).data.fullName).toBe('Lifecycle Updated');
      expect((patched.body as SuccessEnvelope<AuthUserResponse & { phone: string | null }>).data.phone).toBe('+41 22 555 0199');

      // Change password revokes old access token immediately and issues fresh token
      const pwChanged = await request(app)
        .post('/api/auth/change-password')
        .set('Authorization', `Bearer ${firstAccess}`)
        .send({ currentPassword: initialPw, newPassword: newPw });
      expect(pwChanged.status).toBe(200);
      const freshAccess = (pwChanged.body as SuccessEnvelope<AuthUserResponse, { token: string }>).meta?.token ?? '';

      const oldMe = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${firstAccess}`);
      expect(oldMe.status).toBe(401);

      const newMe = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${freshAccess}`);
      expect(newMe.status).toBe(200);

      // Logout revokes active session immediately
      await request(app)
        .post('/api/auth/logout')
        .set('Authorization', `Bearer ${freshAccess}`);
      const afterLogout = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${freshAccess}`);
      expect(afterLogout.status).toBe(401);
    });


    it.each([[-1, 1, 400], [0, 31, 400], [0, 30, 200]])(
      'validates room search from day %i to day %i with HTTP %i', async (start, end, status) => {
        await request(app).get('/api/rooms')
          .query({ checkIn: futureDate(start), checkOut: futureDate(end) }).expect(status);
      },
    );

    it('rejects early check-in and leaves the reservation confirmed', async () => {
      const { body } = await createConfirmedBooking();
      await request(app).patch(`/api/bookings/${body.data.referenceCode}/check-in`)
        .set('Authorization', `Bearer ${adminToken}`).expect(409);
      const result = await testPool.query('SELECT status FROM bookings WHERE id = $1', [body.data.id]);
      expect(result.rows[0].status).toBe('confirmed');
    });

    it.each(['edit', 'check-in'])('rejects expired stay %s', async (action) => {
      const { body } = await createConfirmedBooking();
      await testPool.query('UPDATE bookings SET check_in_date=$1, check_out_date=$2 WHERE id=$3',
        [pastDate(3), futureDate(0), body.data.id]);
      const url = `/api/bookings/${body.data.referenceCode}`;
      if (action === 'edit') {
        await request(app).patch(url).set('Authorization', `Bearer ${adminToken}`)
          .send({ guests: 1 }).expect(400);
        return;
      }
      await request(app).patch(url + '/check-in').set('Authorization', `Bearer ${adminToken}`).expect(409);
    });

    it('supports booking modification, check-in overlap blocking, check-out date release, and guards invalid transitions', async () => {
      const checkIn = futureDate(0);
      const checkOut = futureDate(2);
      const created = await createConfirmedBooking({
        roomId: rooms.deluxeId,
        checkInDate: checkIn,
        checkOutDate: checkOut,
        guests: 2,
      });
      expect(created.status).toBe(201);
      const ref = created.body.data.referenceCode;
      const bToken = created.body.meta?.bookingToken ?? '';

      // Invalid transition: confirmed -> checked_out must be rejected
      const badSkip = await request(app)
        .patch(`/api/bookings/${ref}/check-out`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(badSkip.status).toBe(409);
      expect((badSkip.body as ErrorEnvelope).error.code).toBe('INVALID_STATUS_TRANSITION');

      // Modify confirmed booking dates via guest X-Booking-Token -> recalculates server total
      const modified = await request(app)
        .patch(`/api/bookings/${ref}`)
        .set('X-Booking-Token', bToken)
        .send({
          checkInDate: futureDate(0),
          checkOutDate: futureDate(4),
          specialRequests: 'Late arrival 8 PM',
        });
      expect(modified.status).toBe(200);
      expect((modified.body as SuccessEnvelope<BookingResponse>).data.nights).toBe(4);
      expect((modified.body as SuccessEnvelope<BookingResponse>).data.totalAmount).toBe(1036);
      expect((modified.body as SuccessEnvelope<BookingResponse>).data.specialRequests).toBe('Late arrival 8 PM');

      // Admin check-in (confirmed -> checked_in)
      const checkedIn = await request(app)
        .patch(`/api/bookings/${ref}/check-in`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(checkedIn.status).toBe(200);
      expect((checkedIn.body as SuccessEnvelope<BookingResponse>).data.status).toBe('checked_in');

      // Overlapping booking MUST be blocked while status = checked_in
      const blockedOverlap = await createConfirmedBooking({
        roomId: rooms.deluxeId,
        checkInDate: futureDate(1),
        checkOutDate: futureDate(3),
      });
      expect(blockedOverlap.status).toBe(409);
      expect((blockedOverlap.body as ErrorEnvelope).error.code).toBe('BOOKING_CONFLICT');

      // Cancelling or modifying a checked_in booking is rejected
      const cancelCheckedIn = await request(app)
        .patch(`/api/bookings/${ref}/cancel`)
        .set('X-Booking-Token', bToken);
      expect(cancelCheckedIn.status).toBe(409);
      expect((cancelCheckedIn.body as ErrorEnvelope).error.code).toBe('INVALID_STATUS_TRANSITION');

      // Admin check-out (checked_in -> checked_out) releases dates for rebooking
      const checkedOut = await request(app)
        .patch(`/api/bookings/${ref}/check-out`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(checkedOut.status).toBe(200);
      expect((checkedOut.body as SuccessEnvelope<BookingResponse>).data.status).toBe('checked_out');

      const rebooked = await createConfirmedBooking({
        roomId: rooms.deluxeId,
        checkInDate: futureDate(1),
        checkOutDate: futureDate(3),
      });
      expect(rebooked.status).toBe(201);
    });

    it('serves live admin stats, customers, audit logs, pagination/sorting, formula-safe CSV export, and OpenAPI JSON', async () => {
      // Create booking with formula-like customerName to verify CSV neutralization (CWE-1236)
      await createConfirmedBooking({
        roomId: rooms.suiteId,
        customerName: '=CMD() Guest',
        customerEmail: 'csv@example.com',
        checkInDate: futureDate(12),
        checkOutDate: futureDate(14),
        bearerToken: guestAToken,
      });

      const statsRes = await request(app)
        .get('/api/admin/stats')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(statsRes.status).toBe(200);
      const statsData = (statsRes.body as SuccessEnvelope<AdminStatsResponse & { totalCustomers: number; recentBookings: unknown[] }>).data;
      expect(statsData.totalBookings).toBe(1);
      expect(statsData.totalCustomers).toBeGreaterThanOrEqual(2);
      expect(statsData.recentBookings).toHaveLength(1);

      const listRes = await request(app)
        .get('/api/bookings?sortBy=totalAmount&sortDir=desc&page=1&limit=10')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(listRes.status).toBe(200);
      expect((listRes.body as SuccessEnvelope<BookingResponse[], { total: number; page: number }>).meta?.total).toBe(1);

      const customersRes = await request(app)
        .get('/api/admin/customers')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(customersRes.status).toBe(200);
      expect((customersRes.body as SuccessEnvelope<unknown[]>).data.length).toBeGreaterThanOrEqual(2);

      const auditRes = await request(app)
        .get('/api/admin/audit-logs?entityType=booking')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(auditRes.status).toBe(200);
      expect((auditRes.body as SuccessEnvelope<unknown[]>).data.length).toBeGreaterThanOrEqual(1);

      const csvRes = await request(app)
        .get('/api/admin/bookings/export')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(csvRes.status).toBe(200);
      expect(csvRes.headers['content-type']).toContain('text/csv');
      expect(csvRes.headers['x-export-row-count']).toBe('1');
      expect(csvRes.headers['x-export-truncated']).toBe('false');
      expect(csvRes.text).toContain("'=CMD() Guest");

      // OpenAPI JSON endpoint matches Phase 8 documented routes & security schemes
      const openApiRes = await request(app).get('/api/docs/openapi.json');
      expect(openApiRes.status).toBe(200);
      const spec = openApiRes.body as {
        openapi: string;
        paths: Record<string, unknown>;
        components: { securitySchemes: Record<string, unknown> };
      };
      expect(spec.openapi).toBe('3.0.3');
      expect(Object.keys(spec.paths).length).toBe(26);
      expect(spec.components.securitySchemes).toHaveProperty('refreshCookieAuth');
    });

    it('Phase 8 regressions: serializes concurrent refresh rotation, separates wrong-password code, and maps URIError/query arrays to 400', async () => {
      const regRes = await request(app)
        .post('/api/auth/register')
        .send({
          fullName: 'Phase Eight Guest',
          email: 'phase8.race@example.com',
          password: 'ValidPassword123!',
        });
      expect(regRes.status).toBe(201);
      const guestToken = (regRes.body as SuccessEnvelope<AuthUserResponse, { token: string }>).meta?.token ?? '';
      const cookies = (regRes.headers['set-cookie'] as unknown as string[] | undefined) ?? [];
      const refreshCookie = cookies.find((c) => c.startsWith('agh_refresh='))?.split(';')[0] ?? '';
      expect(refreshCookie).toContain('agh_refresh=');

      // Simultaneous refresh rotation with identical token: exactly 1 succeeds (200) and 1 fails (401)
      const [r1, r2] = await Promise.all([
        request(app).post('/api/auth/refresh').set('Cookie', refreshCookie),
        request(app).post('/api/auth/refresh').set('Cookie', refreshCookie),
      ]);
      expect([r1.status, r2.status].sort()).toEqual([200, 401]);

      // Wrong current password returns INVALID_CREDENTIALS (not generic UNAUTHORIZED)
      const badPw = await request(app)
        .post('/api/auth/change-password')
        .set('Authorization', `Bearer ${guestToken}`)
        .send({ currentPassword: 'WrongPassword123!', newPassword: 'NewPassword456!' });
      expect(badPw.status).toBe(401);
      expect((badPw.body as ErrorEnvelope).error.code).toBe('INVALID_CREDENTIALS');

      // Query array injection on bookings/admin endpoints returns 400 VALIDATION_ERROR
      const arrBookings = await request(app)
        .get('/api/bookings?page[]=2')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(arrBookings.status).toBe(400);
      expect((arrBookings.body as ErrorEnvelope).error.code).toBe('VALIDATION_ERROR');

      // Malformed percent-encoding returns 400 VALIDATION_ERROR (never 500)
      const badUri = await request(app).get('/api/rooms/%E0%A4%A');
      expect(badUri.status).toBe(400);
      expect((badUri.body as ErrorEnvelope).error.code).toBe('VALIDATION_ERROR');
      expect((badUri.body as { error: { requestId?: string } }).error.requestId).toBeTruthy();

      // Atomic booking cancel writes audit log entry in same transaction
      const createRes = await createConfirmedBooking({
        roomId: rooms.suiteId,
        customerName: 'Audit Atomic Guest',
        customerEmail: 'audit.atomic@example.com',
        checkInDate: futureDate(18),
        checkOutDate: futureDate(20),
        guests: 1,
        bearerToken: guestToken,
      });
      expect(createRes.status).toBe(201);
      const createdRef = (createRes.body as SuccessEnvelope<BookingResponse>).data.referenceCode;
      const cancelRes = await request(app)
        .patch(`/api/bookings/${createdRef}/cancel`)
        .set('Authorization', `Bearer ${guestToken}`);
      expect(cancelRes.status).toBe(200);
      const cancelAudit = await request(app)
        .get(`/api/admin/audit-logs?action=booking.cancelled&search=${createdRef}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(cancelAudit.status).toBe(200);
      expect((cancelAudit.body as SuccessEnvelope<unknown[]>).data.length).toBeGreaterThanOrEqual(1);

      // Batch 1 regressions: reject session JWT missing sid claim, verify logout-all ok:true, and CSV export audit log
      const noSidJwt = jwt.sign(
        {
          sub: String(guestAUserId),
          email: GUEST_A_EMAIL,
          fullName: GUEST_A_NAME,
          role: 'guest',
          typ: 'session',
        },
        process.env.JWT_SECRET!,
        { expiresIn: '15m' },
      );
      const noSidRes = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${noSidJwt}`);
      expect(noSidRes.status).toBe(401);

      const exportRes = await request(app)
        .get('/api/admin/bookings/export')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(exportRes.status).toBe(200);
      const exportAudit = await request(app)
        .get('/api/admin/audit-logs?action=booking.exported_csv')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(exportAudit.status).toBe(200);
      expect((exportAudit.body as SuccessEnvelope<unknown[]>).data.length).toBeGreaterThanOrEqual(1);

      const logoutAllRes = await request(app)
        .post('/api/auth/logout-all')
        .set('Authorization', `Bearer ${guestToken}`);
      expect(logoutAllRes.status).toBe(200);
      expect((logoutAllRes.body as SuccessEnvelope<{ ok: boolean; revokedSessions: number }>).data.ok).toBe(true);
    });
  });
});
