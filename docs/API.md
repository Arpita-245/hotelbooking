# REST API Reference

Base URL (local development): `http://localhost:4000/api` (proxied from `http://localhost:5173/api` by Vite).  
Interactive Swagger UI (OpenAPI `3.0.3`): `http://localhost:4000/api/docs`  
Raw specification JSON: `http://localhost:4000/api/docs/openapi.json`

## Response Envelopes

All JSON endpoints return camelCase keys:

```json
{ "data": {}, "meta": { "count": 1 } }
```

Errors include a machine-readable code and request identifier:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Human-readable explanation.",
    "details": { "fieldName": ["Specific issue."] },
    "requestId": "req-uuid"
  }
}
```

Response headers include `X-Request-Id` on all requests and `X-Export-Row-Count` / `X-Export-Truncated` on CSV exports.

## Rate Limits (15-Minute Window per IP)

| Limiter | Max Requests | Routes |
|---|---|---|
| `authRateLimiter` | `30` | `/api/auth/register`, `/api/auth/login`, `/api/auth/change-password` |
| `refreshRateLimiter` | `120` | `/api/auth/refresh` |
| `bookingCreateRateLimiter` | `30` | `POST /api/bookings` |
| `bookingLookupRateLimiter` | `40` | `POST /api/bookings/lookup` |
| `bookingAccessRateLimiter` | `120` | `GET`/`PATCH /api/bookings/:idOrRef*` |

Rate limiting is skipped when `NODE_ENV=test`.

## Infrastructure and Events

| Method | Path | Access | Notes |
|---|---|---|---|
| `GET` | `/api/health` | Public | `200` connected, `503` disconnected. |
| `GET` | `/api/docs/` | Public | Swagger UI HTML. |
| `GET` | `/api/docs/openapi.json` | Public | OpenAPI `3.0.3` spec (`26` documented paths). |
| `GET` | `/api/events` | Public | SSE stream (`connected`, `availability.changed`, `rooms.changed`; zero PII, max `100` clients). |
| `GET` | `/api/admin/events` | Admin | SSE stream (`bookings.changed`, `stats.changed`, `rooms.changed`, `audit.changed`; max `50` clients). |

## Rooms

| Method | Path | Access | Parameters / Body | Notes |
|---|---|---|---|---|
| `GET` | `/api/rooms` | Public | `roomType`, `minPrice`, `maxPrice`, `guests`, `search`, `checkIn`, `checkOut`, `includeUnavailable` (admin only) | `checkIn` and `checkOut` must be paired. `checkIn` must be UTC today or later; max `30` nights (`400 VALIDATION_ERROR`). Zero PII. |
| `GET` | `/api/rooms/:id` | Public | Integer room `id` | Returns room details plus non-PII `bookedRanges` (`confirmed` and `checked_in`). |
| `POST` | `/api/rooms` | Admin | `name`, `roomType`, `pricePerNight`, `description`, `imageUrl`, `maxGuests`, `amenities`, `isAvailable` | `imageUrl` must be relative `/...` (not `//`) or `http(s)://`. |
| `PATCH` | `/api/rooms/:id` | Admin | Partial room fields (min 1 key) | Historical booking snapshots remain unchanged. |
| `DELETE` | `/api/rooms/:id` | Admin | Integer room `id` | Returns `409 ROOM_HAS_BOOKINGS` if referenced by any booking. |

## Authentication and Profile

| Method | Path | Access | Notes |
|---|---|---|---|
| `POST` | `/api/auth/register` | Public | Creates `role: "guest"` only (`bcrypt` cost 12, max 72 UTF-8 bytes). Returns `201` with cookies. `409 EMAIL_EXISTS` on duplicate. |
| `POST` | `/api/auth/login` | Public | Sets `agh_session` (15m), `agh_refresh` (7d), `agh_has_session=1`. Logs `auth.login_succeeded`. |
| `POST` | `/api/auth/refresh` | Refresh cookie or body | Atomic single-use token rotation (`oldTokenHash` predicate). |
| `POST` | `/api/auth/logout` | Public/Session | Revokes current session, closes matching admin SSE streams, clears cookies, logs `auth.logout`. |
| `POST` | `/api/auth/logout-all` | Authenticated | Revokes all active sessions for user, closes admin SSE streams, returns `{ data: { ok: true, revokedSessions } }`. |
| `GET` | `/api/auth/me` | Authenticated | Returns current `AuthUser`. |
| `PATCH` | `/api/auth/profile` | Authenticated | Updates `fullName` and optional `phone`. |
| `POST` | `/api/auth/change-password` | Authenticated | Verifies `currentPassword` (`401 INVALID_CREDENTIALS` on mismatch), updates hash transactionally with CAS, revokes old sessions, issues fresh session. |

## Bookings

| Method | Path | Access | Notes |
|---|---|---|---|
| `POST` | `/api/bookings` | Public / Auth | Ignores client prices/nights; calculates `totalAmount` from PostgreSQL inside a transaction. Returns `201` with `meta.bookingToken`. Maps SQLSTATE `23P01` to `409 BOOKING_CONFLICT`. |
| `POST` | `/api/bookings/lookup` | Public | Case-insensitive `referenceCode` + `customerEmail` match issuing scoped `X-Booking-Token`. |
| `GET` | `/api/bookings/mine` | Authenticated | Strictly `user_id = me.id` ownership. |
| `GET` | `/api/bookings` | Admin | Supports `search`, `email`, `status`, `sortBy` (`createdAt`, `checkInDate`, `totalAmount`, `status`), `sortDir`, `page`, `limit` (clamped to `200`). |
| `GET` | `/api/bookings/:idOrRef` | Admin, owner, or `X-Booking-Token` | Retrieves single reservation folio. |
| `PATCH` | `/api/bookings/:idOrRef` | Admin, owner, or `X-Booking-Token` | Transactional edit of room/dates/guests/notes for `confirmed` stays only. Resulting `checkInDate` (updated or unchanged) must be UTC today or later; max `30` nights. |
| `PATCH` | `/api/bookings/:idOrRef/check-in` | Admin | Locks row (`FOR UPDATE`). Requires `status = 'confirmed'` and UTC today within `[checkInDate, checkOutDate)`. Otherwise `409 INVALID_STATUS_TRANSITION`. |
| `PATCH` | `/api/bookings/:idOrRef/check-out` | Admin | Transitions `checked_in` to `checked_out`, releasing dates immediately. |
| `PATCH` | `/api/bookings/:idOrRef/cancel` | Admin, owner, or `X-Booking-Token` | Transitions `confirmed` to `cancelled` atomically with audit log, releasing dates immediately. |

## Admin Management

| Method | Path | Access | Notes |
|---|---|---|---|
| `GET` | `/api/admin/stats` | Admin | Live PostgreSQL aggregates (`totalRooms`, `availableRooms`, `occupiedRooms`, `totalBookings`, `confirmedBookings`, `checkedInBookings`, `checkedOutBookings`, `cancelledBookings`, `cancellationRate`, `totalCustomers`, `totalRevenue`, `confirmedValue`, `recentBookings`). |
| `GET` | `/api/admin/customers` | Admin | Paginated registered guest directory (`search`, `page`, `limit`) with booking counts and spend. |
| `GET` | `/api/admin/audit-logs` | Admin | Paginated immutable audit trail (`search`, `action`, `entityType`, `page`, `limit`). |
| `GET` | `/api/admin/bookings/export` | Admin | Formula-safe `text/csv` export (`CWE-1236` neutralized, capped at `5000` rows with `X-Export-Row-Count` and `X-Export-Truncated`). Records non-PII `booking.exported_csv` audit entry. |

## Standard Error Codes

`VALIDATION_ERROR` (`400`), `CAPACITY_EXCEEDED` (`400`), `UNAUTHORIZED` (`401`), `INVALID_CREDENTIALS` (`401`), `FORBIDDEN` (`403`), `NOT_FOUND` (`404`), `ROOM_UNAVAILABLE` (`409`), `BOOKING_CONFLICT` (`409`), `ALREADY_CANCELLED` (`409`), `INVALID_STATUS_TRANSITION` (`409`), `EMAIL_EXISTS` (`409`), `ROOM_HAS_BOOKINGS` (`409`), `RATE_LIMITED` (`429`), `INTERNAL_ERROR` (`500`), `SERVICE_UNAVAILABLE` (`503`), `GATEWAY_TIMEOUT` (`504`).
