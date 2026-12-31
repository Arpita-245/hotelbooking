export type RoomType = 'Single' | 'Double' | 'Deluxe' | 'Suite' | 'Family';
export type BookingStatus = 'confirmed' | 'checked_in' | 'checked_out' | 'cancelled';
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
  checkedInAt?: string | null;
  checkedOutAt?: string | null;
  cancelledAt?: string | null;
  modifiedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AuthUser {
  id: number;
  fullName: string;
  email: string;
  phone?: string | null;
  role: UserRole;
}

export interface AdminCustomer {
  id: number;
  fullName: string;
  email: string;
  phone: string | null;
  bookingCount: number;
  confirmedCount: number;
  cancelledCount: number;
  totalSpent: number;
  createdAt: string;
}

export interface AuditLogEntry {
  id: number;
  requestId: string | null;
  actorUserId: number | null;
  actorEmail: string | null;
  actorName: string | null;
  actorRole: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface AdminStats {
  totalRooms: number;
  availableRooms: number;
  inactiveRooms: number;
  occupiedRooms: number;
  totalBookings: number;
  confirmedBookings: number;
  checkedInBookings: number;
  checkedOutBookings: number;
  cancelledBookings: number;
  totalRevenue: number;
  confirmedValue: number;
  cancelledValue: number;
  cancellationRate: number;
  totalCustomers: number;
  recentBookings: Booking[];
}

export interface ApiMeta {
  count?: number;
  total?: number;
  page?: number;
  limit?: number;
  totalPages?: number;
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
  requestId?: string;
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

export interface ModifyBookingPayload {
  roomId?: number;
  checkInDate?: string;
  checkOutDate?: string;
  guests?: number;
  specialRequests?: string | null;
}

export interface LookupBookingPayload {
  referenceCode: string;
  customerEmail: string;
}

export interface AdminBookingQueryParams {
  search?: string;
  email?: string;
  status?: BookingStatus | '';
  sortBy?: 'createdAt' | 'checkInDate' | 'totalAmount' | 'status';
  sortDir?: 'asc' | 'desc';
  page?: number;
  limit?: number;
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
  phone?: string;
}

export interface UpdateProfilePayload {
  fullName?: string;
  phone?: string | null;
}

export interface ChangePasswordPayload {
  currentPassword: string;
  newPassword: string;
}
