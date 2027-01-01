import type {
  AdminBookingQueryParams,
  AdminCustomer,
  AdminStats,
  ApiError,
  ApiResponse,
  AuditLogEntry,
  AuthUser,
  Booking,
  ChangePasswordPayload,
  CreateBookingPayload,
  LoginPayload,
  LookupBookingPayload,
  ModifyBookingPayload,
  RegisterPayload,
  Room,
  RoomDetail,
  RoomQueryParams,
  UpdateProfilePayload,
  UpsertRoomPayload,
} from '../types/api';

const BASE_URL = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/+$/, '');

export const API_BASE_URL = BASE_URL;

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
  skipRefresh?: boolean;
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

export type RefreshStatus = 'ok' | 'unauthorized' | 'error';

let inflightRefresh: Promise<RefreshStatus> | null = null;
let sessionExpiredHandler: (() => void) | null = null;

export function setSessionExpiredHandler(handler: (() => void) | null): void {
  sessionExpiredHandler = handler;
}

export async function refreshAuthSessionStatus(): Promise<RefreshStatus> {
  if (inflightRefresh) {
    return inflightRefresh;
  }
  inflightRefresh = fetch(`${BASE_URL}/auth/refresh`, {
    method: 'POST',
    credentials: 'include',
    headers: { Accept: 'application/json' },
  })
    .then((res): RefreshStatus => {
      if (res.ok) return 'ok';
      if (res.status === 401 || res.status === 403) return 'unauthorized';
      return 'error';
    })
    .catch((): RefreshStatus => 'error')
    .finally(() => {
      inflightRefresh = null;
    });
  return inflightRefresh;
}

export async function refreshAuthSession(): Promise<boolean> {
  return (await refreshAuthSessionStatus()) === 'ok';
}

function hasSessionHintCookie(): boolean {
  if (typeof document === 'undefined') return false;
  return document.cookie.split(';').some((part) => part.trim() === 'agh_has_session=1');
}

function notifySessionExpired(): void {
  if (sessionExpiredHandler) {
    sessionExpiredHandler();
  }
}

async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<ApiResponse<T>> {
  const { method = 'GET', body, bookingToken, signal, skipRefresh = false } = options;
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

  const errorCode = isApiError(payload) ? payload.error.code : undefined;

  // Transparent single-flight refresh on expired 15m access token (never loops, never refreshes wrong credentials)
  if (
    response.status === 401 &&
    !skipRefresh &&
    !bookingToken &&
    errorCode !== 'INVALID_CREDENTIALS' &&
    !path.startsWith('/auth/login') &&
    !path.startsWith('/auth/register') &&
    !path.startsWith('/auth/refresh') &&
    hasSessionHintCookie()
  ) {
    const refreshed = await refreshAuthSession();
    if (refreshed) {
      return apiRequest<T>(path, { ...options, skipRefresh: true });
    }
    notifySessionExpired();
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
      sortBy: params.sortBy || undefined,
      sortDir: params.sortDir || undefined,
      page: params.page,
      limit: params.limit,
    });
    return apiRequest<Booking[]>(`/bookings${qs}`, { signal });
  },

  getBooking(idOrRef: string | number, bookingToken?: string | null, signal?: AbortSignal) {
    return apiRequest<Booking>(`/bookings/${encodeURIComponent(String(idOrRef))}`, {
      bookingToken,
      signal,
    });
  },

  modifyBooking(
    idOrRef: string | number,
    payload: ModifyBookingPayload,
    bookingToken?: string | null,
  ) {
    return apiRequest<Booking>(`/bookings/${encodeURIComponent(String(idOrRef))}`, {
      method: 'PATCH',
      body: payload,
      bookingToken,
    });
  },

  checkInBooking(idOrRef: string | number) {
    return apiRequest<Booking>(`/bookings/${encodeURIComponent(String(idOrRef))}/check-in`, {
      method: 'PATCH',
    });
  },

  checkOutBooking(idOrRef: string | number) {
    return apiRequest<Booking>(`/bookings/${encodeURIComponent(String(idOrRef))}/check-out`, {
      method: 'PATCH',
    });
  },

  cancelBooking(idOrRef: string | number, bookingToken?: string | null) {
    return apiRequest<Booking>(`/bookings/${encodeURIComponent(String(idOrRef))}/cancel`, {
      method: 'PATCH',
      bookingToken,
    });
  },

  // Auth & Profile
  getMe(signal?: AbortSignal) {
    return apiRequest<AuthUser>('/auth/me', { signal });
  },

  login(payload: LoginPayload) {
    return apiRequest<AuthUser>('/auth/login', { method: 'POST', body: payload, skipRefresh: true });
  },

  register(payload: RegisterPayload) {
    return apiRequest<AuthUser>('/auth/register', { method: 'POST', body: payload, skipRefresh: true });
  },

  logout() {
    return apiRequest<{ ok: boolean }>('/auth/logout', { method: 'POST', skipRefresh: true });
  },

  logoutAll() {
    return apiRequest<{ ok: boolean; revokedSessions: number }>('/auth/logout-all', {
      method: 'POST',
    });
  },

  updateProfile(payload: UpdateProfilePayload) {
    return apiRequest<AuthUser>('/auth/profile', { method: 'PATCH', body: payload });
  },

  changePassword(payload: ChangePasswordPayload) {
    return apiRequest<AuthUser>('/auth/change-password', { method: 'POST', body: payload });
  },

  // Admin Management
  getAdminStats(signal?: AbortSignal) {
    return apiRequest<AdminStats>('/admin/stats', { signal });
  },

  getCustomers(params: { search?: string; page?: number; limit?: number } = {}, signal?: AbortSignal) {
    const qs = buildQuery({
      search: params.search?.trim() || undefined,
      page: params.page,
      limit: params.limit,
    });
    return apiRequest<AdminCustomer[]>(`/admin/customers${qs}`, { signal });
  },

  getAuditLogs(
    params: {
      search?: string;
      action?: string;
      entityType?: string;
      page?: number;
      limit?: number;
    } = {},
    signal?: AbortSignal,
  ) {
    const qs = buildQuery({
      search: params.search?.trim() || undefined,
      action: params.action?.trim() || undefined,
      entityType: params.entityType || undefined,
      page: params.page,
      limit: params.limit,
    });
    return apiRequest<AuditLogEntry[]>(`/admin/audit-logs${qs}`, { signal });
  },

  async downloadBookingsCsv(
    params: {
      search?: string;
      status?: string;
      sortBy?: string;
      sortDir?: string;
    } = {},
    skipRefresh = false,
  ): Promise<{ blob: Blob; filename: string; truncated: boolean }> {
    const qs = buildQuery({
      search: params.search?.trim() || undefined,
      status: params.status || undefined,
      sortBy: params.sortBy || undefined,
      sortDir: params.sortDir || undefined,
    });
    let response: Response;
    try {
      response = await fetch(`${BASE_URL}/admin/bookings/export${qs}`, {
        method: 'GET',
        credentials: 'include',
        headers: { Accept: 'text/csv' },
      });
    } catch {
      throw new ApiClientError(
        0,
        'NETWORK_ERROR',
        'Unable to reach the reservation server to export CSV.',
      );
    }

    if (response.status === 401 && !skipRefresh && hasSessionHintCookie()) {
      const refreshed = await refreshAuthSession();
      if (refreshed) {
        return api.downloadBookingsCsv(params, true);
      }
      notifySessionExpired();
    }

    if (!response.ok) {
      let payload: unknown = null;
      const contentType = response.headers.get('content-type') ?? '';
      if (contentType.includes('application/json')) {
        try {
          payload = await response.json();
        } catch {
          payload = null;
        }
      }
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
        `CSV export failed with status ${response.status}.`,
      );
    }

    const blob = await response.blob();
    const disposition = response.headers.get('content-disposition') ?? '';
    const match = /filename="?([^";]+)"?/i.exec(disposition);
    return {
      blob,
      filename: match?.[1] ?? 'aurelia-bookings.csv',
      truncated: response.headers.get('x-export-truncated') === 'true',
    };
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
