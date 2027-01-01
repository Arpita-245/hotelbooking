# ARCHITECTURE.md — Shared System & API Contract

**Brand:** Aurelia Grand Hotel  
**Note:** Historical planning contract kept aligned with the final implementation. For current developer documentation, see [README.md](README.md) and [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md), [`docs/DATABASE.md`](docs/DATABASE.md), [`docs/API.md`](docs/API.md), [`docs/BOOKING_FLOW.md`](docs/BOOKING_FLOW.md), [`docs/SETUP.md`](docs/SETUP.md), and [`docs/TESTING.md`](docs/TESTING.md).

> **Finalized Architecture Notes:** Customer PII is **never** exposed on public endpoints. Auth (`users`, `15m` access JWT + `7d` rotating `refresh_sessions`, `HttpOnly` cookies + Bearer fallback) and scoped guest `X-Booking-Token` protection are active core requirements. `frontend/public/images/` holds all local WebP/PNG hotel and brand assets.

---

## 1. System Architecture

```mermaid
flowchart LR
    U["Browser (Desktop / Mobile)"] --> FE["React + Vite + TS (:5173)\nTailwind CSS"]
    FE -->|"/api/* proxy"| BE["Express + TS (:4000)\nZod · helmet · rate-limit"]
    BE -->|"pg pool (parameterized SQL)"| DB[("PostgreSQL 16 (:5432)\nbtree_gist EXCLUDE constraint")]
```

- **Local Databases:** `hotel_booking` (dev/demo) and `hotel_booking_test` (Vitest/Supertest).
- **Dev Proxy:** Vite forwards `/api/*` → `http://localhost:4000` (same-origin requests in dev; CORS allowlist from `FRONTEND_ORIGIN` for split production deployments).
- **Static Media:** Local bespoke PNGs served from `frontend/public/images/` (zero external CDN flakiness).

---

## 2. Folder Structure

```text
hotelbooking/
├── AGENTS.md                        # Coordinator
├── ARCHITECTURE.md                  # Coordinator
├── TASKS.md                         # Coordinator
├── README.md                        # Agent 04
├── database/                        # Agent 01
│   ├── schema.sql                   # Idempotent DDL (extensions, tables, constraints, indexes, triggers)
│   ├── seed.sql                     # Idempotent sample data (8 rooms + sample bookings)
│   ├── verify.sql                   # Read/constraint verification (rolls back overlap test)
│   └── README.md                    # Short DB notes + psql commands
├── backend/                         # Agent 02 (src/) · Agent 04 (tests/)
│   ├── package.json
│   ├── tsconfig.json
│   ├── vitest.config.ts
│   ├── .env.example
│   ├── src/
│   │   ├── index.ts                 # HTTP server + graceful shutdown
│   │   ├── app.ts                   # Express app factory (exported for Supertest)
│   │   ├── config/env.ts            # Zod-validated env loader
│   │   ├── db/{pool,setup,mappers}.ts
│   │   ├── middleware/{errorHandler,validate,rateLimit,auth}.ts
│   │   ├── modules/rooms/{rooms.schema,rooms.repo,rooms.service,rooms.routes}.ts
│   │   ├── modules/bookings/{bookings.schema,bookings.repo,bookings.service,bookings.routes}.ts
│   │   ├── modules/auth/*           # P2 conditional
│   │   ├── modules/admin/*          # P2 conditional
│   │   └── utils/{dates,reference,httpError,tokens,sql}.ts
│   └── tests/                       # Agent 04
│       └── api.test.ts
├── frontend/                        # Agent 03
│   ├── package.json
│   ├── tsconfig.json
│   ├── vite.config.ts
│   ├── index.html
│   ├── .env.example
│   ├── public/images/               # Bespoke room & hero PNGs
│   └── src/
│       ├── main.tsx
│       ├── App.tsx
│       ├── index.css
│       ├── types/api.ts             # Mirrors Section 4 contracts verbatim
│       ├── lib/{api,format,dates}.ts
│       ├── components/{Layout,Navbar,Footer,RoomCard,RoomFilters,BookingForm,StatusBadge,EmptyState,ErrorBanner}.tsx
│       └── pages/{HomePage,RoomsPage,RoomDetailPage,BookPage,ConfirmationPage,BookingsPage}.tsx
└── docs/screenshots/                # Agent 04
```

---

## 3. PostgreSQL 16 Schema Contract (`database/schema.sql`)

Requires `CREATE EXTENSION IF NOT EXISTS btree_gist;`

### Table: `rooms`
| Column | Type | Constraints |
|---|---|---|
| `id` | `SERIAL` | `PRIMARY KEY` |
| `name` | `VARCHAR(120)` | `NOT NULL` |
| `room_type` | `VARCHAR(40)` | `NOT NULL CHECK (room_type IN ('Single', 'Double', 'Deluxe', 'Suite', 'Family'))` |
| `price_per_night` | `NUMERIC(10, 2)` | `NOT NULL CHECK (price_per_night > 0)` |
| `description` | `TEXT` | `NOT NULL` |
| `image_url` | `TEXT` | `NOT NULL` |
| `max_guests` | `SMALLINT` | `NOT NULL CHECK (max_guests BETWEEN 1 AND 12)` |
| `amenities` | `TEXT[]` | `NOT NULL DEFAULT '{}'` |
| `is_available` | `BOOLEAN` | `NOT NULL DEFAULT TRUE` |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` |

### Table: `users` *(P2 additive — kept in schema now to avoid migration churn)*
| Column | Type | Constraints |
|---|---|---|
| `id` | `SERIAL` | `PRIMARY KEY` |
| `full_name` | `VARCHAR(120)` | `NOT NULL` |
| `email` | `VARCHAR(255)` | `NOT NULL` *(unique via `idx_users_email_lower` on `LOWER(email)`)* |
| `password_hash` | `TEXT` | `NOT NULL` |
| `role` | `VARCHAR(16)` | `NOT NULL DEFAULT 'guest' CHECK (role IN ('guest', 'admin'))` |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` |

### Table: `bookings`
| Column | Type | Constraints |
|---|---|---|
| `id` | `SERIAL` | `PRIMARY KEY` |
| `reference_code` | `VARCHAR(24)` | `NOT NULL UNIQUE` (`AGH-YYYY-XXXXXX`) |
| `room_id` | `INTEGER` | `NOT NULL REFERENCES rooms(id) ON DELETE RESTRICT` |
| `user_id` | `INTEGER` | `NULL REFERENCES users(id) ON DELETE SET NULL` *(P2)* |
| `customer_name` | `VARCHAR(120)` | `NOT NULL` |
| `customer_email` | `VARCHAR(255)` | `NOT NULL` |
| `check_in_date` | `DATE` | `NOT NULL` |
| `check_out_date` | `DATE` | `NOT NULL` |
| `guests` | `SMALLINT` | `NOT NULL CHECK (guests >= 1)` |
| `nights` | `INTEGER` | `GENERATED ALWAYS AS (check_out_date - check_in_date) STORED` |
| `price_per_night_snapshot` | `NUMERIC(10, 2)` | `NOT NULL CHECK (price_per_night_snapshot > 0)` |
| `total_amount` | `NUMERIC(10, 2)` | `NOT NULL CHECK (total_amount > 0)` |
| `status` | `VARCHAR(16)` | `NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'checked_in', 'checked_out', 'cancelled'))` |
| `special_requests` | `TEXT` | `NULL` |
| `checked_in_at` / `checked_out_at` / `cancelled_at` / `modified_at` | `TIMESTAMPTZ` | `NULL` *(migration 002)* |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` |

**Table Constraints:**
- `CONSTRAINT bookings_valid_dates CHECK (check_out_date > check_in_date)`
- `CONSTRAINT bookings_no_overlap EXCLUDE USING gist (room_id WITH =, daterange(check_in_date, check_out_date, '[)') WITH &&) WHERE (status IN ('confirmed', 'checked_in'))`
  - Half-open `[)` range allows same-day checkout/check-in (`10–12` and `12–14` do not conflict).
  - Partial `WHERE (status IN ('confirmed', 'checked_in'))` ensures cancelling or checking out immediately frees those dates.

**Indexes & Triggers:**
- `CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email_lower ON users (LOWER(email));`
- `CREATE INDEX IF NOT EXISTS idx_rooms_filter ON rooms (is_available, room_type, price_per_night);`
- `CREATE INDEX IF NOT EXISTS idx_bookings_room_dates ON bookings (room_id, check_in_date, check_out_date) WHERE status IN ('confirmed', 'checked_in');`
- `CREATE INDEX IF NOT EXISTS idx_bookings_email_lower ON bookings (LOWER(customer_email));`
- `CREATE INDEX IF NOT EXISTS idx_bookings_status_created ON bookings (status, created_at DESC);`
- `CREATE INDEX IF NOT EXISTS idx_bookings_user_id ON bookings (user_id, created_at DESC) WHERE user_id IS NOT NULL;`
- Shared `set_updated_at()` `BEFORE UPDATE` trigger on `rooms`, `users`, and `bookings`.

---

## 4. REST API Contract (`/api`, camelCase JSON)

### Envelopes
- **Success:** `{ "data": <payload>, "meta"?: { "count": number } }`
- **Error:** `{ "error": { "code": string, "message": string, "details"?: Record<string, string[]> } }`

| Error Code | HTTP | Trigger |
|---|---|---|
| `VALIDATION_ERROR` | `400` | Invalid body/query/params (Zod field errors in `details`) |
| `CAPACITY_EXCEEDED` | `400` | `guests > room.max_guests` |
| `UNAUTHORIZED` | `401` | Missing/invalid auth (P2) |
| `FORBIDDEN` | `403` | Non-admin hitting admin endpoint (P2) |
| `NOT_FOUND` | `404` | Room or booking not found |
| `ROOM_UNAVAILABLE` | `409` | `room.is_available === false` |
| `BOOKING_CONFLICT` | `409` | Overlapping confirmed booking (`23P01` or availability check) |
| `ALREADY_CANCELLED` | `409` | Cancelling an already cancelled booking |
| `RATE_LIMITED` | `429` | Rate limit exceeded |
| `INTERNAL_ERROR` | `500` | Unhandled error (no stack trace leaked) |

### Types (Frontend `types/api.ts` & Backend mappers)
```ts
export type RoomType = 'Single' | 'Double' | 'Deluxe' | 'Suite' | 'Family';
export type BookingStatus = 'confirmed' | 'checked_in' | 'checked_out' | 'cancelled';

export interface Room {
  id: number;
  name: string;
  roomType: RoomType;
  pricePerNight: number;      // parsed from PG NUMERIC(10,2)
  description: string;
  imageUrl: string;           // e.g. "/images/room-deluxe-terrace.png"
  maxGuests: number;
  amenities: string[];
  isAvailable: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface BookedRange {
  checkInDate: string;        // "YYYY-MM-DD"
  checkOutDate: string;       // "YYYY-MM-DD"
}

export interface RoomDetail extends Room {
  bookedRanges: BookedRange[]; // upcoming confirmed non-PII stays
}

export interface Booking {
  id: number;
  referenceCode: string;      // "AGH-2026-XXXXXX"
  roomId: number;
  roomName: string;
  roomType: RoomType;
  roomImageUrl: string;
  customerName: string;
  customerEmail: string;      // returned only on authorized endpoints (never public)
  checkInDate: string;        // "YYYY-MM-DD"
  checkOutDate: string;       // "YYYY-MM-DD"
  guests: number;
  nights: number;
  pricePerNightSnapshot: number;
  totalAmount: number;
  status: BookingStatus;
  specialRequests: string | null;
  createdAt: string;
  updatedAt: string;
}
```

### Endpoints (Refined Security & Access Contract)

**Authentication & Authorization Rules:**
- **Session JWT** (`HS256`, `JWT_SECRET`, `15m` expiry, required `sid` claim checked against `refresh_sessions`): delivered via `HttpOnly; SameSite=Lax; Path=/` cookie (`agh_session`; `Secure` in production) AND accepted via `Authorization: Bearer <token>`. Paired with a rotating `7d` opaque refresh token (`agh_refresh`, `path: '/api/auth'`, stored as SHA-256 hash only) and non-secret `agh_has_session=1` hint cookie.
- **Guest Booking Access Token** (`bookingToken`, signed JWT with `{ typ: "booking", bookingId, referenceCode }`, `7d` expiry): returned in `meta.bookingToken` on `POST /api/bookings` and `POST /api/bookings/lookup`. Clients pass it in `X-Booking-Token` header to read, modify, or cancel that specific booking without needing an account.
- **Never leak customer PII** on `GET /api/rooms`, `GET /api/rooms/:id`, or any unauthenticated endpoint.

#### Public Endpoints (No PII)
| Method & Path | Query / Body | Response |
|---|---|---|
| `GET /api/health` | — | `200 { data: { status: "ok", database: "connected" } }` |
| `GET /api/rooms` | `?roomType=&minPrice=&maxPrice=&guests=&search=&checkIn=&checkOut=&includeUnavailable=` *(unavailable rooms only if `includeUnavailable=true` AND caller is `admin`)* | `200 { data: Room[], meta: { count } }` |
| `GET /api/rooms/:id` | numeric `:id` | `200 { data: RoomDetail }` (only non-PII `bookedRanges`) · `404` |
| `POST /api/bookings` | `{ roomId, customerName, customerEmail, checkInDate, checkOutDate, guests, specialRequests? }` *(attaches `userId` if authenticated)* | `201 { data: Booking, meta: { bookingToken } }` · `400` · `404` · `409` |
| `POST /api/bookings/lookup` | `{ referenceCode, customerEmail }` *(rate-limited; exact case-insensitive match required)* | `200 { data: Booking, meta: { bookingToken } }` · `404` |

#### Auth Endpoints
| Method & Path | Body / Access | Response |
|---|---|---|
| `POST /api/auth/register` | `{ fullName, email, password }` *(always creates `role: "guest"`, bcrypt cost 12)* | `201 { data: AuthUser, meta: { token } }` · `409 EMAIL_EXISTS` |
| `POST /api/auth/login` | `{ email, password }` *(rate-limited)* | `200 { data: AuthUser, meta: { token } }` · `401` |
| `POST /api/auth/logout` | — | `200 { data: { ok: true } }` (clears cookie) |
| `GET /api/auth/me` | authenticated user | `200 { data: AuthUser }` · `401` |

#### Protected Booking & Management Endpoints
| Method & Path | Required Access | Response |
|---|---|---|
| `GET /api/bookings/mine` | Authenticated user (`guest` or `admin`) | `200 { data: Booking[], meta: { count } }` (strictly `user_id = me.id` — never unverified email matching) · `401` |
| `GET /api/bookings` | **Admin only** (`?search=&email=&status=`) | `200 { data: Booking[], meta: { count } }` (all saved bookings with assignment fields) · `401` · `403` |
| `GET /api/bookings/:idOrRef` | `admin` OR booking owner OR matching `X-Booking-Token` | `200 { data: Booking }` · `401` (no creds) · `403` (wrong owner/token) · `404` |
| `PATCH /api/bookings/:idOrRef/cancel` | `admin` OR booking owner OR matching `X-Booking-Token` | `200 { data: Booking }` · `401` · `403` · `404` · `409 ALREADY_CANCELLED` |
| `GET /api/admin/stats` | **Admin only** | `200 { data: AdminStats }` · `401` · `403` |
| `POST /api/rooms` | **Admin only** | `201 { data: Room }` · `400` · `401` · `403` |
| `PATCH /api/rooms/:id` | **Admin only** | `200 { data: Room }` · `400` · `401` · `403` · `404` |
| `DELETE /api/rooms/:id` | **Admin only** | `200 { data: { deleted: true, id } }` · `401` · `403` · `404` · `409 ROOM_HAS_BOOKINGS` |

```ts
export interface AuthUser {
  id: number;
  fullName: string;
  email: string;
  role: 'guest' | 'admin';
}

export interface AdminStats {
  totalRooms: number;
  availableRooms: number; // active rooms (is_available = TRUE), includes occupiedRooms
  inactiveRooms: number;
  occupiedRooms: number; // distinct rooms with status = 'checked_in'
  totalBookings: number;
  confirmedBookings: number;
  checkedInBookings: number;
  checkedOutBookings: number;
  cancelledBookings: number;
  totalRevenue: number; // SUM(total_amount) across confirmed, checked_in, and checked_out
  confirmedValue: number; // SUM(total_amount) for status = 'confirmed' only
  cancelledValue: number;
  cancellationRate: number;
  totalCustomers: number; // registered guest accounts (role = 'guest')
  recentBookings: Booking[];
}
```

### Date & Pricing Validation Rules
- `checkInDate` and `checkOutDate` must be strict `YYYY-MM-DD` calendar dates (no invalid dates like `2026-02-31`).
- `checkInDate >= today` (server UTC ISO date string; consistently documented).
- `checkOutDate > checkInDate` (minimum 1 night; max stay 30 nights sanity cap).
- `guests`: integer `>= 1` and `<= room.max_guests`.
- `customerName`: trimmed 2–120 chars; `customerEmail`: valid email, trimmed, max 255 chars; `specialRequests`: optional max 500 chars.
- `totalAmount = Math.round(Number(room.price_per_night) * 100) * nights / 100` calculated server-side inside `BEGIN ... COMMIT` (ignores any client-supplied `nights`, `pricePerNight`, or `totalAmount`).
- If `checkIn` or `checkOut` query param is passed on `GET /api/rooms`, **both** must be valid with `checkIn >= today (UTC)`, `checkOut > checkIn`, and `nights <= 30`, returning only rooms with `is_available = TRUE` and `NOT EXISTS` overlapping active (`confirmed` or `checked_in`) booking.
- `PATCH /api/bookings/:idOrRef` rejects edits when resulting `checkInDate < today (UTC)`. `PATCH /api/bookings/:idOrRef/check-in` validates status and UTC today within `[checkInDate, checkOutDate)` under `FOR UPDATE`.

### Additional Error Codes
- `EMAIL_EXISTS` (`409`) — duplicate registration email
- `ROOM_HAS_BOOKINGS` (`409`) — cannot delete a room referenced by bookings (toggle `isAvailable` instead)

---

## 5. Seed Image Asset Manifest (Shared Between Agent 01 & Agent 03)

All images live in `frontend/public/images/` and are served at `/images/<filename>`:
1. `/images/hero-lobby.png` — Home hero (warm architectural boutique lobby)
2. `/images/room-single-quiet.png` — *Quiet Atelier Single* (`Single`, `$119/night`, max 1)
3. `/images/room-single-courtyard.png` — *Courtyard Study Single* (`Single`, `$139/night`, max 1)
4. `/images/room-double-classic.png` — *Classic Heritage Double* (`Double`, `$179/night`, max 2)
5. `/images/room-double-garden.png` — *Botanical Garden Double* (`Double`, `$199/night`, max 2)
6. `/images/room-deluxe-terrace.png` — *Brass Terrace Deluxe* (`Deluxe`, `$259/night`, max 3)
7. `/images/room-deluxe-panoramic.png` — *Skyline Corner Deluxe* (`Deluxe`, `$289/night`, max 3)
8. `/images/room-suite-aurelia.png` — *The Aurelia Signature Suite* (`Suite`, `$429/night`, max 4)
9. `/images/room-family-residence.png` — *Grand Family Residence* (`Family`, `$349/night`, max 6)

---

## 6. UI Routes & Design System (Agent 03)

- **Routes:**
  - `/` — Home (immersive luxury hero + interactive availability search bar + editorial hotel story + highlights + featured rooms + location/contact)
  - `/rooms` — Rooms catalog with filters (type, min/max price, keyword, dates, guests) & **Book Now**
  - `/rooms/:id` — Room detail (gallery photo, amenities, upcoming non-PII occupied dates, **Book Now**)
  - `/book` *(supports `?roomId=&checkIn=&checkOut=&guests=`)* — Booking form + sticky live price estimate
  - `/confirmation/:referenceCode` — Confirmation receipt (uses `sessionStorage` `bookingToken` or lookup prompt), printable receipt, cancel action
  - `/bookings` — Guest "Find My Booking" (reference + email lookup), "My Bookings" (when signed in), and protected link/tab to **Management View** (`/admin`)
  - `/login` — Dedicated 50/50 split guest sign-in / account creation experience
  - `/staff/login` — Dedicated 55/45 split administrator portal (rejects non-admin accounts server-side & client-side)
  - `/admin` — Protected Admin Management Console (all saved bookings, KPI summary, check-in/check-out, room CRUD, customers, audit logs, CSV export)
- **Palette & Typography (Coastal Luxury — Finalized):**
  - Ground (`porcelain`): `#F6F9FB` · Surface (`chalk`): `#FFFFFF` · Mist (`mist`): `#EAF2F5` · Hairline (`limestone`): `#DCE5EB`
  - Primary/Ink (`ocean`): `#0B1F33` (`ocean-deep`: `#061524`, `ocean-surface`: `#102A44`) · Body (`bark`): `#0F172A` · Muted (`slateink`): `#475569`
  - Accent (`teal`): `#126A70` (`teal-dark`: `#0E555A`, `teal-text`: `#0E5B60`, `teal-soft`: `#E6F3F3`) · Champagne (`champagne`): `#C6A875`
  - Status badges: Confirmed `#0F6B4E` on `#E6F6EF` · Checked in `#0E5B60` on `#E6F3F3` · Completed `#475569` on `#EAF2F5` · Cancelled `#9B1C31` on `#FCECEF`
  - Fonts: `Cormorant Garamond` (display serif, lining numerals on prices) + `Plus Jakarta Sans` (UI/body)
  - Spacing system: CSS `clamp()` tokens (`--space-section`: `36px` mobile / `52px` tablet / `72px` desktop)
  - Brand assets: original stacked transparent white/dark PNG + right-sized WebP assets (`/images/brand/aurelia-logo-{dark,white}.{png,webp}` & `/images/brand/aurelia-monogram-{dark,white}.{png,webp}` + monogram favicon suite)
  - Additional hero/experience media: `/images/hero-pool.{png,webp}`, `/images/hero-pool-mobile.webp`, `/images/exp-terrace.{png,webp}`, `/images/exp-dining.{png,webp}`
  - Route `/profile` — Account profile editor (`PATCH /api/auth/profile`), password change (`POST /api/auth/change-password`), and `POST /api/auth/logout-all`
- **Env Vars:**
  - `backend/.env.example`: `PORT=4000`, `NODE_ENV=development`, `DATABASE_URL=postgresql://localhost:5432/hotel_booking`, `TEST_DATABASE_URL=postgresql://localhost:5432/hotel_booking_test`, `FRONTEND_ORIGIN=http://localhost:5173`, `TRUST_PROXY=false`, `PG_POOL_MAX=20`, `JWT_SECRET=replace-with-at-least-32-char-random-secret`, `ADMIN_EMAIL=admin@aureliagrand.com`, `ADMIN_PASSWORD=replace-with-strong-admin-password`, `ADMIN_FULL_NAME=Aurelia Concierge Admin`
  - `frontend/.env.example`: `VITE_API_BASE_URL=/api`

---

## 7. Phase 7 Extensions (Implemented & Active)

- **Versioned Migrations (`database/migrations/`):** `001_initial_schema.sql` and additive `002_phase7_engineering.sql` tracked in `schema_migrations`, preserving existing records.
- **Expanded Booking Lifecycle:** `status IN ('confirmed', 'checked_in', 'checked_out', 'cancelled')`; `bookings_no_overlap` GiST exclusion constraint guards `WHERE (status IN ('confirmed', 'checked_in'))`. Added `checked_in_at`, `checked_out_at`, `cancelled_at`, `modified_at`, `PATCH /api/bookings/:idOrRef` (transactional modify), `PATCH /api/bookings/:idOrRef/check-in`, `PATCH /api/bookings/:idOrRef/check-out`, plus `sortBy`/`sortDir`/`page`/`limit` on admin `GET /api/bookings`.
- **Auth Session Lifecycle (`refresh_sessions`):** Short-lived `15m` access JWT (`sid` checked against DB for immediate revocation) + opaque `7d` SHA-256 hashed refresh token (`agh_refresh` cookie, `path: '/api/auth'`), `POST /api/auth/refresh`, `POST /api/auth/logout-all`, `PATCH /api/auth/profile`, `POST /api/auth/change-password`, and non-secret `agh_has_session=1` hint cookie.
- **Admin, Observability & Real-Time:** `audit_logs` table, `X-Request-Id` + structured JSON logging (`utils/logger.ts`, `middleware/requestContext.ts`), explicit `*.controller.ts` layers, `GET /api/admin/customers`, `GET /api/admin/audit-logs`, `GET /api/admin/bookings/export` (CWE-1236 formula-safe CSV), expanded `GET /api/admin/stats` (occupied/inactive rooms, cancellation rate, customers, 5 recent bookings), zero-PII SSE (`GET /api/events`) + admin SSE (`GET /api/admin/events`), OpenAPI `3.0.3` Swagger UI (`GET /api/docs/`, `GET /api/docs/openapi.json`), and root `npm run dev` (`scripts/dev.mjs`).
