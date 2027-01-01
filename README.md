<div align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="frontend/public/images/brand/aurelia-logo-white.png" />
    <img src="frontend/public/images/brand/aurelia-logo-dark.png" alt="Aurelia Grand Hotel" width="320" />
  </picture>

  <h1>Aurelia Grand Hotel Booking Management System</h1>
  <p>A full-stack hotel reservation and property management platform built with React, TypeScript, Express, and PostgreSQL 16.</p>

  <p>
    <a href="docs/SETUP.md">Setup Guide</a> &middot;
    <a href="docs/ARCHITECTURE.md">Architecture</a> &middot;
    <a href="docs/DATABASE.md">Database</a> &middot;
    <a href="docs/API.md">API Reference</a> &middot;
    <a href="docs/BOOKING_FLOW.md">Booking Flow</a> &middot;
    <a href="docs/TESTING.md">Testing</a>
  </p>
</div>

---

## Project Overview

Aurelia Grand Hotel is a locally hosted hotel booking web application delivered for the Full-Stack Developer Intern assignment (Ultroniq IT Solution LLP). Guests can explore rooms with live date availability, reserve stays with server-verified pricing, look up or manage bookings via private reference codes or accounts, and print reservation receipts. Staff sign in through a dedicated portal to manage reservations, check-in and check-out workflows, room inventory, pricing, customer records, CSV exports, and audit logs.

**Repository:** [https://github.com/Arpita-245/hotelbooking](https://github.com/Arpita-245/hotelbooking)  
**Hosting:** Local-only setup (no external deployment URL configured).

---

## Application Screenshots

All screenshots were captured directly from the local build using synthetic data backed by PostgreSQL 16.

| Homepage (Desktop) | Scrolled Header Capsule and Residences |
|---|---|
| ![Homepage](docs/screenshots/01-home-desktop.png) | ![Scrolled Header Capsule](docs/screenshots/08-scrolled-capsule.png) |

| Room Listings (Filtered Deluxe) | Room Details and Availability |
|---|---|
| ![Room Listings](docs/screenshots/02-rooms-filtered.png) | ![Room Details](docs/screenshots/03-room-detail.png) |

| Booking Form and Live Estimate | Booking Confirmation Receipt |
|---|---|
| ![Booking Form](docs/screenshots/04-booking-form.png) | ![Booking Confirmation](docs/screenshots/05-confirmation.png) |

| My Stays (Guest Portal) | Guest Sign In and Registration |
|---|---|
| ![My Stays](docs/screenshots/09-my-stays.png) | ![Guest Authentication](docs/screenshots/10-guest-login.png) |

| Staff Portal Login | Admin Dashboard Overview |
|---|---|
| ![Staff Authentication](docs/screenshots/11-staff-login.png) | ![Admin Dashboard](docs/screenshots/06-admin-management.png) |

| Room Management (Admin) | Booking Management (Admin) |
|---|---|
| ![Room Management](docs/screenshots/12-admin-rooms.png) | ![Booking Management](docs/screenshots/13-admin-bookings.png) |

| Mobile Responsive Interface (`390x844`) |
|---|
| <img src="docs/screenshots/07-home-mobile.png" alt="Mobile Homepage" width="280" /> |

---

## Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React 18, Vite 6, TypeScript (strict), Tailwind CSS 3, React Router v6, `lucide-react`, GSAP + ScrollTrigger, Framer Motion, Lenis |
| Backend | Node.js 20+, Express 4, TypeScript (strict), Zod, `pg` (parameterized SQL), `helmet`, `cors`, `express-rate-limit`, `dotenv`, `swagger-ui-express` |
| Auth and Security | `jsonwebtoken` (`HS256`), `bcryptjs` (cost 12), `cookie-parser` (`HttpOnly` cookies + Bearer fallback), scoped `X-Booking-Token`, SHA-256 refresh sessions |
| Database | PostgreSQL 16 + `btree_gist` extension |
| Testing | Vitest + Supertest against isolated PostgreSQL test database |

---

## Features

### Mandatory Assignment Features

| Area | Implemented Capability |
|---|---|
| Home page | Editorial hero, coastal photography, hotel details, interactive availability search bar |
| Room browsing | Available rooms with name, photo, nightly rate, capacity, amenities, and description |
| Book Now action | Direct navigation from room listings and detail pages into pre-filled booking form |
| Booking form | Customer name, email, room selector, check-in/out dates, guest count, optional special requests |
| Booking confirmation | Instant confirmation folio with reference code, rate snapshot, stay summary, and print view |
| Rooms REST API | `GET /api/rooms` and `GET /api/rooms/:id` with filters and zero customer PII |
| Booking APIs | `POST /api/bookings`, `GET /api/bookings/:idOrRef`, `POST /api/bookings/lookup`, `GET /api/bookings/mine`, `GET /api/bookings` |
| Validation | Strict Zod schemas, calendar date validation, capacity limits, 30-night cap, UTC today check |
| Server-side pricing | Transactional integer-cent calculation (`price_per_night * nights`) ignoring client totals |
| PostgreSQL schema | 6 normalized tables (`rooms`, `users`, `bookings`, `refresh_sessions`, `audit_logs`, `schema_migrations`) |
| Booking management | Admin console displaying all saved bookings with ID, reference, guest, room, dates, total, and status |

### Additional Features

- **Database-level double-booking prevention:** PostgreSQL `EXCLUDE USING gist` with half-open `daterange(..., '[)')` guards both `confirmed` and `checked_in` stays while allowing back-to-back same-day turnover.
- **Room search and filtering:** Filter by room type, price range, keyword, guest capacity, and live stay dates.
- **Reference codes and guest lookup:** `AGH-YYYY-XXXXXX` codes paired with case-insensitive reference + email lookup and scoped `X-Booking-Token`.
- **Authentication and authorization:** Guest `/login` and dedicated `/staff/login` portal, 15-minute access JWT, rotating 7-day refresh sessions, session revocation, `/profile`, and password change.
- **Booking lifecycle and modification:** `confirmed`, `checked_in`, `checked_out`, and `cancelled` states, transactional edits preserving original rate snapshots, and locked check-in date-window enforcement.
- **Admin dashboard:** Live PostgreSQL KPIs, recent reservations, room CRUD, customer directory, audit logs, and formula-safe CSV export (`CWE-1236` neutralized).
- **Real-time updates:** Public zero-PII and admin-only Server-Sent Events (`/api/events`, `/api/admin/events`) with bounded reconnection.
- **API documentation:** Locally served OpenAPI `3.0.3` Swagger UI at `http://localhost:4000/api/docs`.
- **Responsive design:** Adaptive layouts across desktop, tablet, and mobile viewports with accessible navigation and reduced-motion support.

---

## System Architecture

```mermaid
flowchart LR
    Browser["Browser Client\n(Desktop, Tablet, Mobile)"]
    FE["React + Vite + TypeScript\nlocalhost:5173"]
    BE["Express + TypeScript API\nlocalhost:4000"]
    DB[("PostgreSQL 16 + btree_gist\nlocalhost:5432")]

    Browser --> FE
    FE -->|"/api/* proxy"| BE
    BE -->|"pg Pool (parameterized SQL)"| DB
    BE -.->|"SSE invalidation events"| FE
```

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the Express middleware pipeline, authentication sequence diagram, SSE communication flow, and security controls.

---

## Database Design

Core tables: `rooms`, `users`, `bookings`, `refresh_sessions`, `audit_logs`, and `schema_migrations`.

```sql
CONSTRAINT bookings_no_overlap EXCLUDE USING gist (
    room_id WITH =,
    daterange(check_in_date, check_out_date, '[)') WITH &&
) WHERE (status IN ('confirmed', 'checked_in'))
```

Using a PostgreSQL GiST exclusion constraint prevents TOCTOU race conditions under parallel booking traffic. Conflicting inserts return `SQLSTATE 23P01`, which the API maps to `409 BOOKING_CONFLICT`. Historical room pricing is preserved via `price_per_night_snapshot`, and `nights` is stored as a generated column (`check_out_date - check_in_date`).

See [docs/DATABASE.md](docs/DATABASE.md) for the full ER diagram, constraints, indexes, and migration details, and [database/README.md](database/README.md) for backup and restore commands.

---

## API Overview

Base URL: `http://localhost:4000/api` | Swagger UI: `http://localhost:4000/api/docs`

- **Health and Events:** `GET /api/health`, `GET /api/docs/openapi.json`, `GET /api/events`, `GET /api/admin/events`
- **Rooms:** `GET /api/rooms`, `GET /api/rooms/:id`, admin `POST`/`PATCH`/`DELETE /api/rooms`
- **Auth:** `POST /api/auth/register`, `login`, `refresh`, `logout`, `logout-all`, `change-password`, `GET /api/auth/me`, `PATCH /api/auth/profile`
- **Bookings:** `POST /api/bookings`, `POST /api/bookings/lookup`, `GET /api/bookings/mine`, admin `GET /api/bookings`, `GET`/`PATCH /api/bookings/:idOrRef`, `check-in`, `check-out`, `cancel`
- **Admin:** `GET /api/admin/stats`, `customers`, `audit-logs`, `bookings/export` (CSV)

See [docs/API.md](docs/API.md) for full parameters, access rules, rate limits, headers, and error codes.

---

## Authentication and Booking Lifecycle

- **Authentication:** `POST /api/auth/login` sets `HttpOnly` `agh_session` (15m JWT with required `sid` claim) and `agh_refresh` (7d rotating token stored as SHA-256 hash). Logout and password changes revoke sessions immediately and close matching admin SSE streams. Guest bookings remain accessible without an account through `X-Booking-Token`.
- **Booking lifecycle:** `confirmed` stays may be modified (resulting `checkInDate >= today` UTC), cancelled, or checked in by an admin during `[checkInDate, checkOutDate)` UTC. Both `cancelled` and `checked_out` release dates immediately.

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and [docs/BOOKING_FLOW.md](docs/BOOKING_FLOW.md) for sequence, state transition, and concurrency diagrams.

---

## Installation and Local Setup

Prerequisites: **Node.js 20+**, **npm 10+**, and **PostgreSQL 16+**.

```bash
# 1. Install backend and frontend dependencies
git clone https://github.com/Arpita-245/hotelbooking.git
cd hotelbooking
npm run install:all

# 2. Create development and isolated test databases
createdb hotel_booking
createdb hotel_booking_test
psql -d hotel_booking_test -v ON_ERROR_STOP=1 -f database/schema.sql

# 3. Configure environment files (replace JWT_SECRET and ADMIN_PASSWORD placeholders)
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env

# 4. Run versioned migrations, seed data, and admin upsert from backend/.env
npm run db:setup

# 5. Start API (:4000), Web (:5173), and Swagger UI (:4000/api/docs) together
npm run dev
```

Common root scripts: `npm run db:migrate`, `npm run db:seed`, `npm run db:setup`, `npm run typecheck`, `npm run build`, `npm run preview`, `npm test`.  
See [docs/SETUP.md](docs/SETUP.md) for environment variable definitions, macOS Homebrew paths, and troubleshooting.

---

## Testing and Performance

### Verified Test Results

| Check | Result |
|---|---|
| `npm test` (Vitest + Supertest, isolated PostgreSQL) | **30 / 30 PASS** (`4.00s`) |
| `npm run typecheck` (backend + frontend `app` and `node`) | **PASS** |
| `npm run build` (backend `tsc` + frontend `vite build`, 26 chunks) | **PASS** |
| `database/verify.sql` (constraints, overlaps, triggers) | **12 / 12 PASS** |
| Live E2E API and recovery harness (isolated QA DB) | **23 / 23 PASS** |
| Chrome CDP workflow and responsive checks (`1440px`, `768px`, `390px`) | **PASS** |

See [docs/TESTING.md](docs/TESTING.md) and [FINAL_QA_REPORT.md](FINAL_QA_REPORT.md) for test group breakdowns and QA evidence.

### Lighthouse Results (Gzipped `frontend/dist`, Post-Redesign `a383bc8`)

| Metric | Desktop | Mobile |
|---|---|---|
| Performance | `99` | `82` |
| Accessibility | `100` | `100` |
| Best Practices | `100` | `100` |
| SEO | `100` | `100` |
| FCP / LCP | `0.4s / 0.9s` | `2.0s / 4.7s` |
| TBT / CLS | `0ms / 0` | `0ms / 0` |

Note: Lighthouse was not re-run after minor Batch 2 polish edits (`Cormorant Garamond` weight `500`, `eager` booking preview) or the `/staff/login` split redesign.

---

## Project Folder Structure

```text
hotelbooking/
├── package.json              # Root scripts (dev, db:*, test, typecheck, build)
├── scripts/dev.mjs           # Starts API + Vite together with clean shutdown
├── backend/
│   ├── .env.example
│   ├── src/
│   │   ├── app.ts            # Express app & middleware pipeline
│   │   ├── index.ts          # HTTP server & graceful SIGTERM shutdown
│   │   ├── config/env.ts     # Zod-validated environment configuration
│   │   ├── db/               # Pool, migrate, seed, setup, row mappers
│   │   ├── middleware/       # Auth, RBAC, rate limits, validation, errors
│   │   ├── modules/          # admin, audit, auth, bookings, docs, events, rooms
│   │   ├── types/            # Shared API & Express type augmentations
│   │   └── utils/            # Dates, tokens, logger, reference codes, SQL helpers
│   └── tests/api.test.ts     # 30 PostgreSQL-backed integration tests
├── database/
│   ├── migrations/           # 001_initial_schema.sql, 002_phase7_engineering.sql
│   ├── schema.sql            # Combined latest idempotent DDL
│   ├── seed.sql              # 8 rooms + 4 sample bookings
│   ├── verify.sql            # Rolled-back SQL constraint proof suite
│   └── README.md             # Local backup & restore guide
├── frontend/
│   ├── .env.example
│   ├── public/images/        # Local WebP/PNG hotel & brand assets
│   └── src/
│       ├── components/       # Header, Footer, SearchBar, BookingForm, modals
│       ├── context/          # AuthContext (HttpOnly session lifecycle)
│       ├── hooks/            # useRealtimeEvents, usePrefersReducedMotion
│       ├── lib/              # api client, bookingTokens, dates, format, media
│       ├── pages/            # Home, Rooms, RoomDetail, Book, Confirmation,
│       │                     # Bookings, Login, StaffLogin, Profile, Admin, 404
│       └── types/            # Frontend API TypeScript interfaces
├── docs/
│   ├── ARCHITECTURE.md
│   ├── DATABASE.md
│   ├── API.md
│   ├── SETUP.md
│   ├── TESTING.md
│   ├── BOOKING_FLOW.md
│   └── screenshots/          # 13 verified application screenshots
├── FINAL_QA_REPORT.md
└── README.md
```

---

## Known Limitations

- **Local-only runtime:** Intentionally configured for local hosting; no live external deployment URL is published.
- **Mobile LCP (`4.7s`):** Simulated slow-4G decoding of `hero-pool-mobile.webp` keeps mobile Performance at `82` (Accessibility, Best Practices, and SEO all score `100`).
- **Deferred semver-major dependency upgrades:** `npm audit` previously reported `zod` (3.x to 4.x), `react-router-dom` (6.x to 7.x), and dev-only `vitest` (2.x to 4.x) as requiring breaking major upgrades outside QA scope.
- **Operational backlog:** No scheduled purge job for expired `refresh_sessions`, no `Idempotency-Key` replay header on `POST /api/bookings`, `GET /api/bookings` without `page`/`limit` remains unbounded for compatibility (the UI always passes `limit=15`), and `totalCustomers` counts registered `guest` accounts only.

---

## Future Improvements

- Add a scheduled cleanup task for expired/revoked `refresh_sessions` rows.
- Support `Idempotency-Key` headers on `POST /api/bookings` for resilient retries on flaky networks.
- Upgrade `zod`, `react-router-dom`, and `vitest` major versions alongside targeted regression testing.
- Add optional SMTP/transactional email delivery for reservation confirmations and cancellation receipts.
- Add automated Playwright visual regression checks in CI against containerized PostgreSQL 16.
- Add multi-currency and seasonal rate-plan support without breaking immutable historical booking snapshots.

---

## Media Attribution

All hotel photography, icons, and brand assets are stored locally in `frontend/public/images/` with no runtime dependency on external image CDNs. Assets include bespoke Aurelia Grand Hotel branding and interiors paired with royalty-free photography licensed for commercial and non-commercial use.
