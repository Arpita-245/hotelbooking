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

export interface BookingTokenPayload {
  typ: 'booking';
  bookingId: number;
  referenceCode: string;
}
