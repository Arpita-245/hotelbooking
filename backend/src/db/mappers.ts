import type {
  AuthUser,
  BookedRange,
  Booking,
  BookingStatus,
  Room,
  RoomType,
  UserRole,
} from '../types/api';

export interface RoomRow {
  id: number;
  name: string;
  room_type: RoomType;
  price_per_night: string | number;
  description: string;
  image_url: string;
  max_guests: number;
  amenities: string[];
  is_available: boolean;
  created_at: Date | string;
  updated_at: Date | string;
}

export interface BookedRangeRow {
  check_in_date: string | Date;
  check_out_date: string | Date;
}

export interface BookingRow {
  id: number;
  reference_code: string;
  room_id: number;
  user_id: number | null;
  room_name: string;
  room_type: RoomType;
  room_image_url: string;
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

export interface UserRow {
  id: number;
  full_name: string;
  email: string;
  password_hash: string;
  phone: string | null;
  role: UserRole;
  password_changed_at: Date | string | null;
  created_at: Date | string;
  updated_at: Date | string;
}

function toNumber(value: string | number): number {
  return typeof value === 'number' ? value : Number(value);
}

function toIsoString(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

function toNullableIsoString(value: Date | string | null | undefined): string | null {
  if (!value) return null;
  return toIsoString(value);
}

function toDateString(value: Date | string): string {
  if (typeof value === 'string') {
    return value.slice(0, 10);
  }
  const year = value.getUTCFullYear();
  const month = String(value.getUTCMonth() + 1).padStart(2, '0');
  const day = String(value.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function mapRoomRow(row: RoomRow): Room {
  return {
    id: Number(row.id),
    name: row.name,
    roomType: row.room_type,
    pricePerNight: toNumber(row.price_per_night),
    description: row.description,
    imageUrl: row.image_url,
    maxGuests: Number(row.max_guests),
    amenities: Array.isArray(row.amenities) ? row.amenities : [],
    isAvailable: Boolean(row.is_available),
    createdAt: toIsoString(row.created_at),
    updatedAt: toIsoString(row.updated_at),
  };
}

export function mapBookedRangeRow(row: BookedRangeRow): BookedRange {
  return {
    checkInDate: toDateString(row.check_in_date),
    checkOutDate: toDateString(row.check_out_date),
  };
}

export function mapBookingRow(row: BookingRow): Booking {
  return {
    id: Number(row.id),
    referenceCode: row.reference_code,
    roomId: Number(row.room_id),
    roomName: row.room_name,
    roomType: row.room_type,
    roomImageUrl: row.room_image_url,
    customerName: row.customer_name,
    customerEmail: row.customer_email,
    checkInDate: toDateString(row.check_in_date),
    checkOutDate: toDateString(row.check_out_date),
    guests: Number(row.guests),
    nights: Number(row.nights),
    pricePerNightSnapshot: toNumber(row.price_per_night_snapshot),
    totalAmount: toNumber(row.total_amount),
    status: row.status,
    specialRequests: row.special_requests ?? null,
    checkedInAt: toNullableIsoString(row.checked_in_at),
    checkedOutAt: toNullableIsoString(row.checked_out_at),
    cancelledAt: toNullableIsoString(row.cancelled_at),
    modifiedAt: toNullableIsoString(row.modified_at),
    createdAt: toIsoString(row.created_at),
    updatedAt: toIsoString(row.updated_at),
  };
}

export function mapUserRow(row: UserRow): AuthUser {
  return {
    id: Number(row.id),
    fullName: row.full_name,
    email: row.email,
    phone: row.phone ?? null,
    role: row.role,
  };
}
