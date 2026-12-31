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
  checkInDate: string;
  checkOutDate: string;
}

export interface RoomDetail extends Room {
  bookedRanges: BookedRange[];
}

export interface Booking {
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
  checkedInAt: string | null;
  checkedOutAt: string | null;
  cancelledAt: string | null;
  modifiedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AuthUser {
  id: number;
  fullName: string;
  email: string;
  phone: string | null;
  role: UserRole;
  sessionId?: string;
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

export interface BookingTokenPayload {
  typ: 'booking';
  bookingId: number;
  referenceCode: string;
}
