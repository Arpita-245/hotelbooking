import type {
  AdminBookingQueryParams,
  AdminStats,
  ApiError,
  ApiResponse,
  AuthUser,
  Booking,
  CreateBookingPayload,
  LoginPayload,
  LookupBookingPayload,
  RegisterPayload,
  Room,
  RoomDetail,
  RoomQueryParams,
  UpsertRoomPayload,
} from '../types/api';

const BASE_URL = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/+$/, '');

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: Record<string, string[]>;

  constructor(
    status: number,
    code: string,
    message: string,
    details?: Record<string, string[]>,
  ) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  bookingToken?: string | null;
  signal?: AbortSignal;
}

function isApiError(value: unknown): value is ApiError {
  return (
    typeof value === 'object' &&
    value !== null &&
    'error' in value &&
    typeof (value as ApiError).error === 'object' &&
    (value as ApiError).error !== null &&
    typeof (value as ApiError).error.message === 'string'
  );
}

async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<ApiResponse<T>> {
  const { method = 'GET', body, bookingToken, signal } = options;
  const headers: Record<string, string> = {
    Accept: 'application/json',
  };

  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (bookingToken) {
    headers['X-Booking-Token'] = bookingToken;
  }

  let response: Response;
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      method,
      headers,
      credentials: 'include',
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err;
    }
    throw new ApiClientError(
      0,
      'NETWORK_ERROR',
      'Unable to reach the reservation server. Please verify your connection and try again.',
    );
  }

  let payload: unknown = null;
  const contentType = response.headers.get('content-type') ?? '';
  if (contentType.includes('application/json')) {
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }
  }

  if (!response.ok) {
    if (isApiError(payload)) {
      throw new ApiClientError(
        response.status,
        payload.error.code || 'API_ERROR',
        payload.error.message,
        payload.error.details,
      );
    }
    throw new ApiClientError(
      response.status,
      'API_ERROR',
      response.status >= 500
        ? 'An unexpected server error occurred. Please try again shortly.'
        : `Request failed with status ${response.status}.`,
    );
  }

  if (typeof payload === 'object' && payload !== null && 'data' in payload) {
    return payload as ApiResponse<T>;
  }

  throw new ApiClientError(500, 'INVALID_RESPONSE', 'Received an unexpected response from the server.');
}

function buildQuery(params: Record<string, string | number | boolean | undefined>): string {
  const sp = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '' && value !== false) {
      sp.set(key, String(value));
    }
  }
  const qs = sp.toString();
  return qs ? `?${qs}` : '';
}

export const api = {
  // Public Rooms
  getRooms(params: RoomQueryParams = {}, signal?: AbortSignal) {
    const qs = buildQuery({
      roomType: params.roomType || undefined,
      minPrice: params.minPrice,
      maxPrice: params.maxPrice,
      guests: params.guests,
      search: params.search?.trim() || undefined,
      checkIn: params.checkIn || undefined,
      checkOut: params.checkOut || undefined,
      includeUnavailable: params.includeUnavailable || undefined,
    });
    return apiRequest<Room[]>(`/rooms${qs}`, { signal });
  },

  getRoomById(id: number, signal?: AbortSignal) {
    return apiRequest<RoomDetail>(`/rooms/${encodeURIComponent(String(id))}`, { signal });
  },

  // Public Booking Creation & Lookup
  createBooking(payload: CreateBookingPayload) {
    return apiRequest<Booking>('/bookings', { method: 'POST', body: payload });
  },

  lookupBooking(payload: LookupBookingPayload) {
    return apiRequest<Booking>('/bookings/lookup', { method: 'POST', body: payload });
  },

  // Protected Bookings
  getMyBookings(signal?: AbortSignal) {
    return apiRequest<Booking[]>('/bookings/mine', { signal });
  },

  getAllBookings(params: AdminBookingQueryParams = {}, signal?: AbortSignal) {
    const qs = buildQuery({
      search: params.search?.trim() || undefined,
      email: params.email?.trim() || undefined,
      status: params.status || undefined,
    });
    return apiRequest<Booking[]>(`/bookings${qs}`, { signal });
  },

  getBooking(idOrRef: string | number, bookingToken?: string | null, signal?: AbortSignal) {
    return apiRequest<Booking>(`/bookings/${encodeURIComponent(String(idOrRef))}`, {
      bookingToken,
      signal,
    });
  },

  cancelBooking(idOrRef: string | number, bookingToken?: string | null) {
    return apiRequest<Booking>(`/bookings/${encodeURIComponent(String(idOrRef))}/cancel`, {
      method: 'PATCH',
      bookingToken,
    });
  },

  // Auth
  getMe(signal?: AbortSignal) {
    return apiRequest<AuthUser>('/auth/me', { signal });
  },

  login(payload: LoginPayload) {
    return apiRequest<AuthUser>('/auth/login', { method: 'POST', body: payload });
  },

  register(payload: RegisterPayload) {
    return apiRequest<AuthUser>('/auth/register', { method: 'POST', body: payload });
  },

  logout() {
    return apiRequest<{ ok: boolean }>('/auth/logout', { method: 'POST' });
  },

  // Admin Management
  getAdminStats(signal?: AbortSignal) {
    return apiRequest<AdminStats>('/admin/stats', { signal });
  },

  createRoom(payload: UpsertRoomPayload) {
    return apiRequest<Room>('/rooms', { method: 'POST', body: payload });
  },

  updateRoom(id: number, payload: Partial<UpsertRoomPayload>) {
    return apiRequest<Room>(`/rooms/${encodeURIComponent(String(id))}`, {
      method: 'PATCH',
      body: payload,
    });
  },

  deleteRoom(id: number) {
    return apiRequest<{ deleted: boolean; id: number }>(
      `/rooms/${encodeURIComponent(String(id))}`,
      { method: 'DELETE' },
    );
  },
};
