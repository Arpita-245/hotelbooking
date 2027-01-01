# Aurelia Grand Hotel — Hotel Booking Management System

**Repository:** [https://github.com/Arpita-245/hotelbooking](https://github.com/Arpita-245/hotelbooking)  
**Deployment:** Local setup only (no external deployment URL yet — see [Deployment Notes](#deployment-notes)).

A full-stack hotel reservation and inventory management application built with **React**, **TypeScript**, **Node.js / Express**, and **PostgreSQL 16**. Designed around strict database-level double-booking prevention, server-side pricing integrity, zero-PII public endpoints, and a coastal luxury hospitality UI.

---

## Feature Matrix

### Core Assignment Requirements
- ✅ Browse available rooms with photo, type, capacity, amenities, and nightly rate
- ✅ Dedicated booking flow with customer name, email, check-in/out dates, guest count, and optional special requests
- ✅ Strict validation (calendar dates, past dates, inverted ranges, stay length cap, email format, room capacity, unavailable rooms)
- ✅ Server-side pricing calculation inside a PostgreSQL transaction (ignores client-supplied totals/nights)
- ✅ Persistent PostgreSQL storage (`rooms`, `users`, `bookings`) with live confirmation receipts
- ✅ Management view displaying all saved bookings with room, guest, date, pricing, and status fields
- ✅ Clean responsive UI across desktop, tablet, and mobile viewports

### Production Refinements
- ✅ Database-enforced overlap prevention (`EXCLUDE USING gist` + `btree_gist` on half-open `daterange [)`)
- ✅ Concurrent race-condition safety (`Promise.all` × 5 simultaneous requests → 1 × `201`, 4 × `409 BOOKING_CONFLICT`)
- ✅ Same-day checkout/check-in (back-to-back stays permitted) and instant date release on cancellation
- ✅ Room catalog filters (room type, min/max price, keyword search, guest capacity, and live date availability)
- ✅ Human-readable booking reference codes (`AGH-YYYY-XXXXXX`) + case-insensitive guest lookup
- ✅ Role-based authentication (`HttpOnly` JWT cookie + Bearer fallback) & scoped guest `X-Booking-Token` receipts
- ✅ Admin KPI dashboard (`GET /api/admin/stats`) + room inventory CRUD with safe `ON DELETE RESTRICT` handling
- ✅ Isolated Vitest + Supertest integration test suite (`30/30` passing against `hotel_booking_test`)
- ✅ Versioned additive PostgreSQL migrations (`001_initial_schema.sql`, `002_phase7_engineering.sql`) preserving existing data
- ✅ Full auth lifecycle: `15m` access JWT + rotating `7d` SHA-256 refresh sessions (`refresh_sessions`), revocation, `/profile`, password change, and `logout-all`
- ✅ Complete booking lifecycle: `confirmed` → `checked_in` → `checked_out` / `cancelled`, transactional modification, and `EXCLUDE USING gist` overlap blocking for both `confirmed` and `checked_in`
- ✅ Real-time SSE sync (`/api/events` zero-PII public + `/api/admin/events` admin), immutable `audit_logs`, customer directory, formula-safe CSV export, structured JSON logs with `X-Request-Id`
- ✅ Local interactive OpenAPI 3.0.3 Swagger UI at `http://localhost:4000/api/docs` (`GET /api/docs/openapi.json`)
- ✅ Single-command local startup: `npm run dev` (root `scripts/dev.mjs`)

---

## Tech Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React 18, Vite 6, TypeScript (strict), Tailwind CSS 3, React Router v6, `lucide-react`, GSAP + ScrollTrigger, Framer Motion, Lenis, WebP `<picture>`, stacked transparent PNG brand assets |
| **Backend** | Node.js 20, Express 4, TypeScript (strict), Zod, `pg` (100% parameterized SQL), `helmet`, `cors`, `express-rate-limit`, `dotenv` |
| **Auth & Security** | `jsonwebtoken` (`HS256`), `bcryptjs` (cost 12), `cookie-parser` (`HttpOnly` cookie + Bearer header), scoped `X-Booking-Token` |
| **Database** | PostgreSQL 16 + `btree_gist` extension |
| **Testing** | Vitest + Supertest against isolated PostgreSQL `hotel_booking_test` |

---

## Architecture

```mermaid
flowchart LR
    U["Browser (Desktop / Mobile)"] --> FE["React + Vite + TS (:5173)\nTailwind CSS"]
    FE -->|"/api/* proxy"| BE["Express + TS (:4000)\nZod · helmet · rate-limit"]
    BE -->|"pg pool (parameterized SQL)"| DB[("PostgreSQL 16 (:5432)\nbtree_gist EXCLUDE constraint")]
```

- **Dev proxy:** Vite forwards `/api/*` → `http://localhost:4000` so dev requests stay same-origin (with configurable `FRONTEND_ORIGIN` CORS allowlist for split production deployments).
- **Project layout:** `database/` (idempotent DDL, seed data, SQL verification) · `backend/` (`src/` modular Express API + `tests/api.test.ts`) · `frontend/` (React SPA + local `public/images/`) · `docs/screenshots/`.

---

## Database Design & Double-Booking Prevention

Schema lives in [`database/schema.sql`](database/schema.sql) and is completely idempotent (pure SQL, runnable by both `psql` and Node's `pg` driver).

- **`rooms`** — Inventory catalog (`room_type` enum check, `price_per_night NUMERIC(10,2)`, `max_guests` 1–12, `TEXT[] amenities`, `is_available`).
- **`users`** — Accounts with `role IN ('guest', 'admin')` and unique case-insensitive index `idx_users_email_lower`. Admin credentials are seeded only from `backend/.env` via `npm run db:setup` (never hardcoded in SQL).
- **`bookings`** — Reservations referencing `rooms(id) ON DELETE RESTRICT` and nullable `users(id) ON DELETE SET NULL`, unique `reference_code` (`AGH-YYYY-XXXXXX`), **stored generated column** `nights = (check_out_date - check_in_date)`, and immutable `price_per_night_snapshot` so future room price edits never alter historical receipts.

### The Core Constraint: `bookings_no_overlap`

```sql
CREATE EXTENSION IF NOT EXISTS btree_gist;

CONSTRAINT bookings_no_overlap EXCLUDE USING gist (
    room_id WITH =,
    daterange(check_in_date, check_out_date, '[)') WITH &&
) WHERE (status IN ('confirmed', 'checked_in'))
```

- **Half-open range `[)`:** Includes check-in date and excludes check-out date, so one guest checking out on May 12 and another checking in on May 12 do **not** conflict.
- **Partial index predicate `WHERE (status IN ('confirmed', 'checked_in'))`:** Both upcoming confirmed reservations and currently occupied check-ins block overlaps. Cancelling or checking out immediately frees those dates for rebooking without deleting historical records.
- **Why PostgreSQL instead of check-then-insert or SQLite?**
  - Application-level *"SELECT existing → if none, INSERT"* has a classic TOCTOU race condition under concurrent traffic: two requests can both see zero overlaps and both insert.
  - PostgreSQL evaluates GiST exclusion constraints atomically at commit time, guaranteeing **exactly one** winner even under simultaneous load. The second insert raises SQLSTATE `23P01`, which the API maps cleanly to `409 BOOKING_CONFLICT`.
  - SQLite lacks `daterange` types, `btree_gist`, and native `EXCLUDE` constraints, making atomic date-range integrity far harder to guarantee.

---

## Security & Privacy Design

- **Zero PII on public endpoints:** `GET /api/rooms` and `GET /api/rooms/:id` never return customer names, emails, booking IDs, or reference codes. Room details expose only upcoming non-PII `bookedRanges` (`checkInDate`, `checkOutDate`).
- **Ownership without unverified email takeover:** Authenticated bookings link to `users.id`. `GET /api/bookings/mine`, `GET /api/bookings/:idOrRef`, and `PATCH /api/bookings/:idOrRef/cancel` match strictly on `user_id = me.id` (never email string matching), preventing an attacker from registering someone else's email to claim or cancel an anonymous booking.
- **Guest `X-Booking-Token` flow:** `POST /api/bookings` and `POST /api/bookings/lookup` (rate-limited, exact `referenceCode` + case-insensitive `customerEmail`) issue a scoped JWT (`{ typ: "booking", bookingId, referenceCode }`). Guests pass it via `X-Booking-Token` to view receipts or cancel without creating an account.
- **Admin RBAC:** `GET /api/bookings`, `GET /api/admin/stats`, `includeUnavailable=true`, and room mutations (`POST`/`PATCH`/`DELETE /api/rooms`) require an authenticated `admin` (`401` unauthenticated, `403` non-admin).
- **Server-side integer-cent pricing:** Totals are computed inside `BEGIN ... COMMIT` from the database row (`Math.round(price * 100) * nights / 100`), preventing floating-point drift and ignoring any client-supplied `nights`, `pricePerNight`, or `totalAmount`.
- **Hardening defaults:** 100% parameterized `pg` queries, strict Zod validation (rejecting invalid calendar dates, INT4 overflow IDs, and type coercion like boolean `guests`), `helmet` headers, explicit `cors` allowlist, `express-rate-limit` on auth/lookup routes, `bcryptjs` cost 12, and zero hardcoded secrets.

---

## Local Setup Guide

### Prerequisites
- Node.js `v20+` and npm `v10+`
- PostgreSQL `16+` running locally on `localhost:5432` (macOS Homebrew path below)

### 1. Create Databases (macOS Homebrew PostgreSQL 16)

```bash
export PATH="/opt/homebrew/opt/postgresql@16/bin:$PATH"

createdb hotel_booking
createdb hotel_booking_test

# Apply schema only to the isolated test DB (tests seed/truncate their own fixtures)
psql -d hotel_booking_test -v ON_ERROR_STOP=1 -f database/schema.sql
```

*(If `psql` / `createdb` are already on your `PATH`, skip the `export` line.)*

### 2. Configure Environment Variables

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

Edit `backend/.env` and replace placeholder secrets before starting:
- `JWT_SECRET` — at least 32 random characters (e.g., generate with `openssl rand -hex 32`)
- `ADMIN_EMAIL` / `ADMIN_PASSWORD` / `ADMIN_FULL_NAME` — initial admin account seeded by `npm run db:setup` (never commit `.env`!)
- `DATABASE_URL` — `postgresql://localhost:5432/hotel_booking`
- `TEST_DATABASE_URL` — `postgresql://localhost:5432/hotel_booking_test`
- `FRONTEND_ORIGIN` — `http://localhost:5173`

`frontend/.env` uses `VITE_API_BASE_URL=/api`.

### 3. Install, Seed & Verify Database

```bash
cd backend
npm install
npm run db:setup   # Runs database/migrations/, database/seed.sql, and seeds admin from .env
cd ..

# Optional: run rolled-back SQL constraint proof (verifies SQLSTATE 23P01, [) ranges, triggers)
psql -d hotel_booking -f database/verify.sql
```

### 4. Start Backend & Frontend Together (Single Root Command)

```bash
# Starts API (:4000), Web (:5173), and Swagger UI (:4000/api/docs)
npm run dev
```

Or run individually:
- `npm run install:all` — install backend & frontend dependencies
- `npm run db:migrate` — apply versioned migrations in `database/migrations/` (preserves existing data)
- `npm run db:seed` — run idempotent seed data (`database/seed.sql`)
- `npm run db:setup` — migrations + seed + admin upsert from `backend/.env`
- `npm run typecheck` — strict TypeScript checks across backend & frontend
- `npm run build` — production builds (`backend/dist` + `frontend/dist`)
- `npm run preview` — local preview of `frontend/dist` with `/api` proxy
- `npm test` — Vitest + Supertest integration suite against `hotel_booking_test`

For local PostgreSQL backup & restore (`pg_dump` / `pg_restore`), see [`database/README.md`](database/README.md).

### 5. Run Integration Tests & Type/Build Checks

```bash
# Backend integration tests (runs against TEST_DATABASE_URL / hotel_booking_test)
cd backend
npm test
npm run typecheck
npm run build

# Frontend typecheck & production build
cd ../frontend
npm run typecheck
npm run build
```

> **Safety guard:** `backend/tests/api.test.ts` checks that both `TEST_DATABASE_URL` and PostgreSQL's `SELECT current_database()` contain `"test"` before executing any `TRUNCATE`, so your dev database can never be wiped accidentally.

---

## REST API Reference (`/api`)

All responses use camelCase JSON envelopes:
- **Success:** `{ "data": <payload>, "meta"?: { "count"?: number, "token"?: string, "bookingToken"?: string } }`
- **Error:** `{ "error": { "code": string, "message": string, "details"?: Record<string, string[]> } }`

### Public Endpoints (No PII)

| Method & Path | Query / Body | Response |
|---|---|---|
| `GET /api/health` | — | `200 { data: { status: "ok", database: "connected" } }` · `503` if disconnected |
| `GET /api/docs/` & `/api/docs/openapi.json` | — | Swagger UI HTML & OpenAPI `3.0.3` specification |
| `GET /api/events` | — | Public SSE stream (`connected`, `availability.changed`, `rooms.changed`; zero PII) |
| `GET /api/rooms` | `?roomType=&minPrice=&maxPrice=&guests=&search=&checkIn=&checkOut=&includeUnavailable=` *(unavailable rooms only if `admin`)* | `200 { data: Room[], meta: { count } }` |
| `GET /api/rooms/:id` | numeric `:id` | `200 { data: RoomDetail }` *(non-PII `bookedRanges` only)* · `400` · `404` |
| `POST /api/bookings` | `{ roomId, customerName, customerEmail, checkInDate, checkOutDate, guests, specialRequests? }` | `201 { data: Booking, meta: { bookingToken } }` · `400` · `404` · `409` |
| `POST /api/bookings/lookup` | `{ referenceCode, customerEmail }` *(rate-limited, exact case-insensitive match)* | `200 { data: Booking, meta: { bookingToken } }` · `404` |

### Auth Endpoints

| Method & Path | Body / Access | Response |
|---|---|---|
| `POST /api/auth/register` | `{ fullName, email, password, phone? }` *(always creates `role: "guest"`, bcrypt cost 12)* | `201 { data: AuthUser, meta: { token } }` · `409 EMAIL_EXISTS` |
| `POST /api/auth/login` | `{ email, password }` *(rate-limited)* | `200 { data: AuthUser, meta: { token } }` · `401` |
| `POST /api/auth/refresh` | `agh_refresh` cookie or optional `{ refreshToken }` *(atomic single-use rotation)* | `200 { data: AuthUser, meta: { token } }` · `401` |
| `POST /api/auth/logout` | — | `200 { data: { ok: true } }` *(revokes session & clears cookies)* |
| `POST /api/auth/logout-all` | Authenticated user | `200 { data: { ok: true, revokedSessions } }` · `401` |
| `GET /api/auth/me` | Authenticated user | `200 { data: AuthUser }` · `401` |
| `PATCH /api/auth/profile` | Authenticated user (`{ fullName?, phone? }`) | `200 { data: AuthUser }` · `400` · `401` |
| `POST /api/auth/change-password` | Authenticated user (`{ currentPassword, newPassword }`, transactional revocation) | `200 { data: AuthUser, meta: { token } }` · `401 INVALID_CREDENTIALS` |

### Protected Booking & Management Endpoints

| Method & Path | Required Access | Response |
|---|---|---|
| `GET /api/bookings/mine` | Authenticated user (`user_id = me.id` only) | `200 { data: Booking[], meta: { count } }` · `401` |
| `GET /api/bookings` | **Admin only** (`?search=&email=&status=&sortBy=&sortDir=&page=&limit=`) | `200 { data: Booking[], meta: { count, total, page, limit, totalPages } }` · `401` · `403` |
| `GET /api/bookings/:idOrRef` | `admin` OR owner (`user_id`) OR matching `X-Booking-Token` | `200 { data: Booking }` · `401` · `403` · `404` |
| `PATCH /api/bookings/:idOrRef` | `admin` OR owner (`user_id`) OR matching `X-Booking-Token` | `200 { data: Booking }` · `400` · `401` · `403` · `404` · `409` |
| `PATCH /api/bookings/:idOrRef/check-in` | **Admin only** (`confirmed → checked_in`) | `200 { data: Booking }` · `401` · `403` · `404` · `409 INVALID_STATUS_TRANSITION` |
| `PATCH /api/bookings/:idOrRef/check-out` | **Admin only** (`checked_in → checked_out`) | `200 { data: Booking }` · `401` · `403` · `404` · `409 INVALID_STATUS_TRANSITION` |
| `PATCH /api/bookings/:idOrRef/cancel` | `admin` OR owner (`user_id`) OR matching `X-Booking-Token` | `200 { data: Booking }` · `401` · `403` · `404` · `409 ALREADY_CANCELLED` |
| `GET /api/admin/stats` | **Admin only** | `200 { data: AdminStats }` · `401` · `403` |
| `GET /api/admin/customers` | **Admin only** (`?search=&page=&limit=`) | `200 { data: AdminCustomer[], meta }` · `401` · `403` |
| `GET /api/admin/audit-logs` | **Admin only** (`?action=&entityType=&search=&page=&limit=`) | `200 { data: AuditLogEntry[], meta }` · `401` · `403` |
| `GET /api/admin/bookings/export` | **Admin only** (`?search=&email=&status=&sortBy=&sortDir=`) | `200 text/csv` (`X-Export-Row-Count`, `X-Export-Truncated`) · `401` · `403` |
| `GET /api/admin/events` | **Admin only** | Admin SSE stream (`bookings.changed`, `stats.changed`, `rooms.changed`, `audit.changed`) |
| `POST /api/rooms` | **Admin only** | `201 { data: Room }` · `400` · `401` · `403` |
| `PATCH /api/rooms/:id` | **Admin only** | `200 { data: Room }` · `400` · `401` · `403` · `404` |
| `DELETE /api/rooms/:id` | **Admin only** | `200 { data: { deleted: true, id } }` · `401` · `403` · `404` · `409 ROOM_HAS_BOOKINGS` |

**Standard error codes:** `VALIDATION_ERROR` (`400`), `CAPACITY_EXCEEDED` (`400`), `UNAUTHORIZED` (`401`), `FORBIDDEN` (`403`), `NOT_FOUND` (`404`), `ROOM_UNAVAILABLE` (`409`), `BOOKING_CONFLICT` (`409`), `ALREADY_CANCELLED` (`409`), `EMAIL_EXISTS` (`409`), `ROOM_HAS_BOOKINGS` (`409`), `RATE_LIMITED` (`429`), `INTERNAL_ERROR` (`500`).

---

### Viewing the Protected Admin / Booking Management Console

To protect customer PII, `GET /api/bookings` and `/admin` require an authenticated administrator session:
1. Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in your local `backend/.env` (never committed to Git).
2. Run `npm run db:setup` inside `backend/` to upsert that administrator account with `bcryptjs` (cost 12).
3. Open `http://localhost:5173/staff/login`, sign in with those credentials, and you will be redirected to `/admin` (showing KPIs, all saved bookings with ID/guest/room/dates/total/status, search & filters, check-in/check-out, CSV export, customer directory, audit logs, and room inventory CRUD).

---

## Screenshots

| View | Preview |
|---|---|
| Home (Desktop Hero) | ![Home Desktop](docs/screenshots/01-home-desktop.png) |
| Rooms & Suites Filtered (`Deluxe`) | ![Rooms Filtered](docs/screenshots/02-rooms-filtered.png) |
| Room Detail & Occupied Ranges | ![Room Detail](docs/screenshots/03-room-detail.png) |
| Booking Form & Live Estimate | ![Booking Form](docs/screenshots/04-booking-form.png) |
| Confirmed Reservation Folio (`/confirmation/:ref`) | ![Confirmed Reservation Folio](docs/screenshots/05-confirmation.png) |
| Protected Staff Console (`/admin`) | ![Staff Portal Dashboard](docs/screenshots/06-admin-management.png) |
| Home (Mobile `500×900` headless viewport) | ![Home Mobile](docs/screenshots/07-home-mobile.png) |
| Flush Header + Center Capsule & 3-Up Residences | ![Scrolled Header Capsule](docs/screenshots/08-scrolled-capsule.png) |
| My Stays (Redesigned Two-Column Guest Portal) | ![My Stays](docs/screenshots/09-my-stays.png) |
| Guest Sign In & Create Account (`/login`) | ![Guest Login](docs/screenshots/10-guest-login.png) |
| Dedicated Staff Portal Login (`/staff/login`) | ![Staff Login](docs/screenshots/11-staff-login.png) |

---

## How to Explain This Project in an Interview

1. **Atomic double-booking prevention:** Explain how `EXCLUDE USING gist` with half-open `daterange(..., '[)')` and `WHERE (status IN ('confirmed', 'checked_in'))` eliminates race conditions at the PostgreSQL layer—allowing same-day turnover and instant rebooking on cancellation or check-out—while mapping SQLSTATE `23P01` to `409 BOOKING_CONFLICT`.
2. **Defense-in-depth pricing & validation:** Walk through how Zod blocks bad calendar dates, INT4 overflow, and boolean coercion at the boundary, while the booking transaction reads `rooms.price_per_night` directly from PostgreSQL and snapshots it with integer-cent math—never trusting client totals.
3. **Practical privacy & authorization:** Describe why public endpoints expose zero PII, why anonymous guests receive a scoped `X-Booking-Token` for receipt/cancel actions, and why account ownership matches `user_id` strictly rather than email strings to stop unverified email takeover.
4. **Clean relational modeling:** Highlight `ON DELETE RESTRICT` on `rooms` (preserving booking history via soft availability toggles), the stored generated `nights` column, and `updated_at` triggers keeping timestamps consistent.
5. **Test discipline:** Point to `backend/tests/api.test.ts`—30 real-PostgreSQL integration tests covering the 5-way `Promise.all` concurrency race, back-to-back stays, room search UTC/30-night bounds, early & expired check-in/edit guards, refresh token rotation & revocation, profile/password change, transactional modification, check-in overlap blocking / check-out release, CSV formula neutralization, RBAC/takeover regressions, missing-`sid` JWT rejection, audit trail assertions, OpenAPI JSON, and a safety guard preventing accidental truncation of non-test DBs.

---

## Deployment Notes

- **Database (Neon / Supabase / RDS PostgreSQL 16):** Ensure `btree_gist` is enabled (supported on Neon and Supabase). Run `database/schema.sql`, `database/seed.sql`, and set `ADMIN_EMAIL` / `ADMIN_PASSWORD` / `JWT_SECRET` in the backend host before running `npm run db:setup`.
- **Backend (Render / Railway / Fly.io):** Root directory `backend/`, build command `npm run build`, start command `npm start`. Set `NODE_ENV=production` (enables `Secure` flag on session cookies), `DATABASE_URL`, `JWT_SECRET`, and `FRONTEND_ORIGIN` to the exact deployed frontend URL.
- **Frontend (Vercel / Netlify):** Root directory `frontend/`, build command `npm run build`, output directory `dist/`. Set `VITE_API_BASE_URL` to your deployed backend URL (e.g., `https://api.example.com/api`) and configure SPA rewrite rules so routes like `/rooms/:id` and `/confirmation/:referenceCode` serve `index.html`.

---

## Media Attribution

All photography and hero artwork are stored locally inside `frontend/public/images/` (zero runtime dependency on external CDNs). Assets consist of bespoke local PNGs generated for Aurelia Grand Hotel alongside royalty-free interior photography sourced from Pexels (licensed for free commercial and non-commercial use).
