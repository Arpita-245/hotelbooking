<div align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="frontend/public/images/brand/aurelia-logo-white.png" />
    <img src="frontend/public/images/brand/aurelia-logo-dark.png" alt="Aurelia Grand Hotel" width="300" />
  </picture>

  <h1>Aurelia Grand Hotel</h1>
  <p>Full-stack hotel booking and property management platform with database-enforced double-booking prevention, server-side pricing, real-time updates, and role-protected administration.</p>

  <p>
    <img alt="React 18" src="https://img.shields.io/badge/React-18-0B1F33?style=flat-square&logo=react&logoColor=61DAFB" />
    <img alt="TypeScript 5.7" src="https://img.shields.io/badge/TypeScript-5.7-0B1F33?style=flat-square&logo=typescript&logoColor=3178C6" />
    <img alt="Vite 6" src="https://img.shields.io/badge/Vite-6-0B1F33?style=flat-square&logo=vite&logoColor=646CFF" />
    <img alt="Tailwind CSS 3" src="https://img.shields.io/badge/Tailwind_CSS-3-0B1F33?style=flat-square&logo=tailwindcss&logoColor=38BDF8" />
    <img alt="Node.js 20+" src="https://img.shields.io/badge/Node.js-20%2B-0B1F33?style=flat-square&logo=nodedotjs&logoColor=5FA04E" />
    <img alt="Express 4" src="https://img.shields.io/badge/Express-4-0B1F33?style=flat-square&logo=express&logoColor=FFFFFF" />
    <img alt="PostgreSQL 16" src="https://img.shields.io/badge/PostgreSQL-16-0B1F33?style=flat-square&logo=postgresql&logoColor=4169E1" />
    <img alt="Vitest" src="https://img.shields.io/badge/Vitest-30%2F30_passing-0F6B4E?style=flat-square&logo=vitest&logoColor=FCC72B" />
  </p>
</div>

<p align="center">
  <img src="docs/screenshots/01-home-desktop.png" alt="Aurelia Grand Hotel homepage preview" width="100%" />
</p>

<p align="center">
  <a href="#key-features">Features</a> &middot;
  <a href="#technology-stack">Tech Stack</a> &middot;
  <a href="#quick-start">Quick Start</a> &middot;
  <a href="#local-urls">Local URLs</a> &middot;
  <a href="#system-architecture">Architecture</a> &middot;
  <a href="#database-schema">Database</a> &middot;
  <a href="#screenshots">Screenshots</a> &middot;
  <a href="#api-documentation">API Docs</a> &middot;
  <a href="#testing-and-performance">Testing</a>
</p>

---

## Key Features

- **Double-booking prevention:** PostgreSQL `EXCLUDE USING gist` with half-open `daterange(..., '[)')` blocks overlapping `confirmed` and `checked_in` stays atomically while allowing same-day check-out and check-in.
- **Transactional server-side pricing:** Totals are computed in integer cents inside a PostgreSQL transaction from `rooms.price_per_night`. Client-supplied prices and nights are ignored, and `price_per_night_snapshot` preserves historical rates.
- **Real-time SSE updates:** Public zero-PII (`/api/events`) and admin-only (`/api/admin/events`) Server-Sent Events synchronize availability, bookings, and dashboard metrics across browser tabs with bounded reconnection.
- **Authentication and access control:** `HttpOnly` 15-minute access JWTs, rotating 7-day SHA-256 refresh sessions with revocation, separate `/login` and `/staff/login` portals, `admin` RBAC, strict `user_id` ownership checks, and scoped `X-Booking-Token` receipts for guests without accounts.
- **Complete guest flow:** Homepage, live availability search, room filters (type, price, keyword, guests, dates), room detail with non-PII occupied windows, booking form, printable confirmation receipt (`AGH-YYYY-XXXXXX`), modification, and cancellation.
- **Admin management console:** Live PostgreSQL KPIs, recent reservations, booking lifecycle actions (`confirmed`, `checked_in`, `checked_out`, `cancelled`) with UTC stay-window checks, room CRUD, customer directory, immutable audit logs, and formula-safe CSV export.

---

## Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React 18, Vite 6, TypeScript (strict), Tailwind CSS 3, React Router v6, Lucide React, GSAP + ScrollTrigger, Framer Motion, Lenis |
| Backend | Node.js 20+, Express 4, TypeScript (strict), Zod, `pg` (parameterized SQL), Helmet, CORS, `express-rate-limit`, Swagger UI |
| Security | `jsonwebtoken` (`HS256`), `bcryptjs` (cost 12), `cookie-parser`, `HttpOnly` cookies, SHA-256 refresh store, `X-Booking-Token` |
| Database | PostgreSQL 16 with `btree_gist` |
| Testing | Vitest + Supertest against an isolated PostgreSQL test database |

---

## Quick Start

Run the entire project locally in a few minutes. No external paid services or cloud accounts are required.

**Prerequisites:** Node.js `20+`, npm `10+`, and PostgreSQL `16+` running on `localhost:5432`. *(On macOS Homebrew, prefix PostgreSQL commands or export `/opt/homebrew/opt/postgresql@16/bin` on `PATH`.)*

```bash
# 1. Clone and install dependencies
git clone https://github.com/Arpita-245/hotelbooking.git
cd hotelbooking
npm run install:all

# 2. Create development and isolated test databases
createdb hotel_booking
createdb hotel_booking_test
psql -d hotel_booking_test -v ON_ERROR_STOP=1 -f database/schema.sql

# 3. Create environment files
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

### Configure Environment and Admin Account

Edit `backend/.env` before running database setup (never commit `.env` files):

1. Set `JWT_SECRET` to a random value of at least 32 characters (for example, `openssl rand -hex 32`).
2. Set your own local administrator credentials via `ADMIN_EMAIL`, `ADMIN_PASSWORD` (8 to 72 UTF-8 bytes), and optional `ADMIN_FULL_NAME`.
3. Keep `DATABASE_URL` (`hotel_booking`) and `TEST_DATABASE_URL` (`hotel_booking_test`) pointing to separate databases.

No admin password is hardcoded in SQL or source code; `npm run db:setup` hashes `ADMIN_PASSWORD` with `bcryptjs` (cost 12) and upserts that administrator account.

```bash
# 4. Run migrations, seed 8 rooms + 4 sample bookings, and create the admin account
npm run db:setup

# 5. Start API (:4000) and web app (:5173) together
npm run dev

# 6. Verify everything passes (optional evaluator check, ~4s)
npm test
```

For full environment variable tables, production preview commands, and troubleshooting, see [docs/SETUP.md](docs/SETUP.md). For backup and restore instructions, see [database/README.md](database/README.md).

---

## Local URLs

Once `npm run dev` is running:

| Surface | URL | Access |
|---|---|---|
| Homepage | [http://localhost:5173](http://localhost:5173) | Public |
| Rooms and Filters | [http://localhost:5173/rooms](http://localhost:5173/rooms) | Public |
| My Stays (Lookup and Account Stays) | [http://localhost:5173/bookings](http://localhost:5173/bookings) | Public lookup / Authenticated |
| Guest Sign In and Registration | [http://localhost:5173/login](http://localhost:5173/login) | Public |
| Staff Portal Login | [http://localhost:5173/staff/login](http://localhost:5173/staff/login) | Admin credentials from `backend/.env` |
| Admin Dashboard | [http://localhost:5173/admin](http://localhost:5173/admin) | Admin only |
| API Health Check | [http://localhost:4000/api/health](http://localhost:4000/api/health) | Public |
| Swagger UI (OpenAPI 3.0.3) | [http://localhost:4000/api/docs](http://localhost:4000/api/docs) | Public |

---

## System Architecture

```mermaid
flowchart LR
    Browser["Browser\n(Desktop, Tablet, Mobile)"]
    FE["React 18 + Vite 6\nlocalhost:5173"]
    BE["Express 4 + TypeScript\nlocalhost:4000"]
    DB[("PostgreSQL 16\nbtree_gist · localhost:5432")]

    Browser --> FE
    FE -->|"/api/* proxy"| BE
    BE -->|"pg Pool (parameterized SQL)"| DB
    BE -.->|"SSE invalidation events"| FE
```

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the Express middleware pipeline, authentication sequence diagram, SSE communication flow, folder structure, and media provenance.

---

## Database Schema

```mermaid
erDiagram
    rooms ||--o{ bookings : "RESTRICT"
    users ||--o{ bookings : "SET NULL"
    users ||--o{ refresh_sessions : "CASCADE"
    users ||--o{ audit_logs : "SET NULL"

    rooms {
        serial id PK
        varchar name
        varchar room_type
        numeric price_per_night
        smallint max_guests
        boolean is_available
    }
    users {
        serial id PK
        varchar full_name
        varchar email UK
        varchar phone
        text password_hash
        varchar role
    }
    bookings {
        serial id PK
        varchar reference_code UK
        integer room_id FK
        integer user_id FK
        date check_in_date
        date check_out_date
        integer nights "GENERATED"
        numeric price_per_night_snapshot
        numeric total_amount
        varchar status
    }
    refresh_sessions {
        uuid id PK
        integer user_id FK
        text token_hash UK
        timestamptz expires_at
        timestamptz revoked_at
    }
    audit_logs {
        bigserial id PK
        varchar request_id
        integer actor_user_id FK
        varchar action
        varchar entity_type
        jsonb metadata
    }
    schema_migrations {
        varchar version PK
        timestamptz applied_at
    }
```

See [docs/DATABASE.md](docs/DATABASE.md) for full column definitions, constraints, partial indexes, and advisory-locked migrations.

---

## Screenshots

<details>
<summary><strong>Guest Experience</strong> (Scrolled Header, Rooms, Details, Booking Form, Receipt, My Stays)</summary>

| Scrolled Header Capsule and Residences | Filtered Room Listings |
|---|---|
| ![Scrolled Header Capsule](docs/screenshots/08-scrolled-capsule.png) | ![Room Listings](docs/screenshots/02-rooms-filtered.png) |

| Room Details and Availability | Booking Form and Live Estimate |
|---|---|
| ![Room Details](docs/screenshots/03-room-detail.png) | ![Booking Form](docs/screenshots/04-booking-form.png) |

| Confirmation Receipt | My Stays Portal |
|---|---|
| ![Confirmation Receipt](docs/screenshots/05-confirmation.png) | ![My Stays](docs/screenshots/09-my-stays.png) |

</details>

<details>
<summary><strong>Authentication Portals</strong> (Guest Sign In and Staff Portal)</summary>

| Guest Sign In and Registration | Staff Portal Login |
|---|---|
| ![Guest Login](docs/screenshots/10-guest-login.png) | ![Staff Login](docs/screenshots/11-staff-login.png) |

</details>

<details>
<summary><strong>Admin Dashboard</strong> (Overview, Room Management, Booking Management)</summary>

| Admin Dashboard Overview |
|---|
| ![Admin Dashboard](docs/screenshots/06-admin-management.png) |

| Room Management | Booking Management |
|---|---|
| ![Room Management](docs/screenshots/12-admin-rooms.png) | ![Booking Management](docs/screenshots/13-admin-bookings.png) |

</details>

<details>
<summary><strong>Mobile Interface</strong> (`390x844`)</summary>

<p align="center">
  <img src="docs/screenshots/07-home-mobile.png" alt="Mobile homepage at 390x844" width="280" />
</p>

</details>

---

## API Documentation

- Interactive Swagger UI (when running locally): [http://localhost:4000/api/docs](http://localhost:4000/api/docs)
- OpenAPI `3.0.3` JSON (`26` documented paths): [http://localhost:4000/api/docs/openapi.json](http://localhost:4000/api/docs/openapi.json)
- Written endpoint, rate-limit, and error-code reference: [docs/API.md](docs/API.md)
- Booking lifecycle, state transitions, and concurrency diagrams: [docs/BOOKING_FLOW.md](docs/BOOKING_FLOW.md)

---

## Testing and Performance

| Check | Verified Result |
|---|---|
| Integration tests (`npm test`, isolated PostgreSQL) | **30 / 30 passing** (`4.00s`) |
| SQL constraint proof (`database/verify.sql`) | **12 / 12 passing** |
| Live E2E API and recovery harness (isolated DB) | **23 / 23 passing** |
| Type checks and production builds (`npm run typecheck && npm run build`) | **Passing** (`26` Vite chunks) |
| Fresh-checkout setup and `npm run dev` shutdown check | **Passing** (`health=200`, clean `SIGTERM`) |

| Lighthouse Metric (gzipped `frontend/dist`) | Desktop | Mobile |
|---|---|---|
| Performance | `99` | `82` |
| Accessibility | `100` | `100` |
| Best Practices | `100` | `100` |
| SEO | `100` | `100` |
| FCP / LCP / TBT / CLS | `0.4s / 0.9s / 0ms / 0` | `2.0s / 4.7s / 0ms / 0` |

*Note: Lighthouse scores reflect the gzipped coastal redesign build prior to adding `Cormorant Garamond` weight `500`, `eager` loading on the booking preview image, and the split `/staff/login` redesign (no new JavaScript dependencies were added). Full test breakdowns are in [docs/TESTING.md](docs/TESTING.md) and [FINAL_QA_REPORT.md](FINAL_QA_REPORT.md).*

---

## Known Limitations

- **Local-only hosting:** Configured strictly for local execution with no public deployment URL.
- **Mobile LCP (`4.7s`):** Simulated slow-4G hero image decoding limits mobile Performance to `82` while Accessibility, Best Practices, and SEO remain `100`.
- **Deferred major dependency upgrades:** Previously reported `npm audit` items require semver-major upgrades (`zod` 3.x to 4.x, `react-router-dom` 6.x to 7.x, and dev-only `vitest` 2.x to 4.x).
- **Operational backlog:** No scheduled purge job for expired `refresh_sessions`, no `Idempotency-Key` replay header on `POST /api/bookings`, `GET /api/bookings` without `page`/`limit` stays unbounded for backward compatibility (the UI always requests `limit=15`), and `totalCustomers` counts registered `guest` accounts only.

---

## Future Improvements

- Scheduled cleanup task for expired and revoked `refresh_sessions`.
- `Idempotency-Key` support on `POST /api/bookings` for resilient network retries.
- Controlled major-version upgrades for `zod`, `react-router-dom`, and `vitest`.
- Optional transactional email delivery for confirmations and cancellations.
- Automated Playwright visual regression tests in CI with PostgreSQL 16.
- Physical room-unit inventory split (`room_types` and `room_units`) for multi-unit hotels.

---

## Author and Acknowledgements

**Author:** [Arpita-245](https://github.com/Arpita-245)  
**Assignment:** Full-Stack Developer Intern Assignment, Ultroniq IT Solution LLP.  
**Media:** Original brand assets, three bespoke room images, and nine locally bundled photographs sourced from Pexels (check the [Pexels License](https://www.pexels.com/license/) for current terms). Individual photo IDs are documented in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#media-sources-frontendpublicimages).
