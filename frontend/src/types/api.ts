export type RoomType = 'Single' | 'Double' | 'Deluxe' | 'Suite' | 'Family';
export type BookingStatus = 'confirmed' | 'cancelled';
export type UserRole = 'guest' | 'admin';

export interface Room {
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

export interface BookedRange {
  checkInDate: string; // "YYYY-MM-DD"
  checkOutDate: string; // "YYYY-MM-DD"
}

export interface RoomDetail extends Room {
  bookedRanges: BookedRange[];
}

export interface Booking {
  id: number;
  referenceCode: string; // "AGH-2026-XXXXXX"
  roomId: number;
  roomName: string;
  roomType: RoomType;
  roomImageUrl: string;
  customerName: string;
  customerEmail: string;
  checkInDate: string; // "YYYY-MM-DD"
  checkOutDate: string; // "YYYY-MM-DD"
  guests: number;
  nights: number;
  pricePerNightSnapshot: number;
  totalAmount: number;
  status: BookingStatus;
  specialRequests: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AuthUser {
  id: number;
  fullName: string;
  email: string;
  role: UserRole;
}

export interface AdminStats {
  totalRooms: number;
  availableRooms: number;
  totalBookings: number;
  confirmedBookings: number;
  cancelledBookings: number;
  totalRevenue: number;
}

export interface ApiMeta {
  count?: number;
  token?: string;
  bookingToken?: string;
}

export interface ApiResponse<T> {
  data: T;
  meta?: ApiMeta;
}

export interface ApiErrorBody {
  code: string;
  message: string;
  details?: Record<string, string[]>;
}

export interface ApiError {
  error: ApiErrorBody;
}

export interface RoomQueryParams {
  roomType?: RoomType | '';
  minPrice?: string | number;
  maxPrice?: string | number;
  guests?: string | number;
  search?: string;
  checkIn?: string;
  checkOut?: string;
  includeUnavailable?: boolean;
}

export interface CreateBookingPayload {
  roomId: number;
  customerName: string;
  customerEmail: string;
  checkInDate: string;
  checkOutDate: string;
  guests: number;
  specialRequests?: string;
}

export interface LookupBookingPayload {
  referenceCode: string;
  customerEmail: string;
}

export interface AdminBookingQueryParams {
  search?: string;
  email?: string;
  status?: BookingStatus | '';
}

export interface UpsertRoomPayload {
  name: string;
  roomType: RoomType;
  pricePerNight: number;
  description: string;
  imageUrl: string;
  maxGuests: number;
  amenities: string[];
  isAvailable: boolean;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface RegisterPayload {
  fullName: string;
  email: string;
  password: string;
}
