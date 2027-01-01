# System Architecture

This document describes the runtime architecture, module boundaries, authentication flow, and real-time event streaming for Aurelia Grand Hotel. For schema details see [DATABASE.md](DATABASE.md), for endpoint payloads see [API.md](API.md), and for reservation rules see [BOOKING_FLOW.md](BOOKING_FLOW.md).

## High-Level System Architecture

The application runs entirely locally as a three-tier stack with a single Vite dev proxy keeping browser API calls same-origin.

```mermaid
flowchart LR
    Browser["Browser Client\n(Desktop, Tablet, Mobile)"]
    FE["React 18 + Vite 6 + TypeScript\nlocalhost:5173"]
    BE["Express 4 + TypeScript API\nlocalhost:4000"]
    DB[("PostgreSQL 16 + btree_gist\nlocalhost:5432")]
    Docs["Swagger UI (OpenAPI 3.0.3)\n/api/docs"]
    SSE["Server-Sent Events Hub\n/api/events & /api/admin/events"]

    Browser --> FE
    FE -->|"/api/* proxy"| BE
    BE --> Docs
    BE --> SSE
    SSE -.->|"invalidation signals"| FE
    BE -->|"pg Pool (parameterized SQL)"| DB
```

## Layer Separation

| Layer | Path | Responsibility |
|---|---|---|
| Presentation | `frontend/src/pages/`, `frontend/src/components/` | Route views, coastal design system, GSAP/Framer Motion choreography, forms, accessible modals, print receipt layout. |
| Client State & API | `frontend/src/context/AuthContext.tsx`, `frontend/src/hooks/`, `frontend/src/lib/` | Typed `fetch` wrapper with single-flight `401` refresh retry, `HttpOnly` cookie sessions, SSE reconnection backoff, UTC date helpers. |
| API Middleware | `backend/src/middleware/` | Request IDs, structured JSON logs, Helmet CSP, CORS allowlist, rate limiters, Zod validation, `attachSession`, centralized PG error mapping. |
| Feature Modules | `backend/src/modules/{admin,audit,auth,bookings,docs,events,rooms}/` | Controller, Service, Repository, Routes, and Zod Schema separation. |
| Persistence | `database/migrations/`, `database/schema.sql`, `database/seed.sql` | Additive versioned SQL migrations, `EXCLUDE USING gist` overlap constraint, generated `nights` column, `updated_at` triggers. |

## Express Middleware Pipeline

Requests enter `backend/src/app.ts` in this order so infrastructure endpoints stay healthy even during database interruptions:

1. `requestContext` assigns `X-Request-Id` and logs structured completion JSON.
2. `helmet` sets restrictive security headers (`default-src 'none'`, `frame-ancestors 'none'`).
3. `cors` allows configured `FRONTEND_ORIGIN` origins with `credentials: true` and exposes `X-Request-Id`, `X-Export-Truncated`, and `X-Export-Row-Count`.
4. `/api` sets `Cache-Control: no-store`.
5. `express.json({ limit: '100kb' })` and `cookieParser()`.
6. `/api/docs` (Swagger UI with scoped CSP), `/api/health` (`200` or `503`), `/api/events`, and `/api/admin/events` (uses its own `attachSession` and `requireAdmin`).
7. `attachSession` populates `req.user` from `agh_session` cookie or Bearer JWT, verifying session revocation against `refresh_sessions`.
8. Feature routers: `/api/auth`, `/api/rooms`, `/api/bookings`, `/api/admin`.
9. JSON `404` fallback and centralized `errorHandler`.

## Authentication and Session Flow

Guest and administrator logins share the same hardened authentication service while using separate pages (`/login` and `/staff/login`). Admin authorization is always enforced on the server.

```mermaid
sequenceDiagram
    actor User
    participant Web as React SPA
    participant API as Express Auth API
    participant DB as PostgreSQL

    User->>Web: Submit email and password
    Web->>API: POST /api/auth/login
    API->>DB: Lookup user by LOWER(email)
    API->>API: bcrypt.compare (cost 12)
    API->>DB: INSERT refresh_sessions (SHA-256 hash)
    API->>DB: INSERT audit_logs (auth.login_succeeded)
    API-->>Web: 200 AuthUser + HttpOnly agh_session (15m), agh_refresh (7d), agh_has_session=1

    Note over Web,API: Access token expires after 15 minutes
    Web->>API: Protected API request
    API-->>Web: 401 UNAUTHORIZED
    Web->>API: POST /api/auth/refresh (single-flight)
    API->>DB: Atomic UPDATE WHERE token_hash = old AND revoked_at IS NULL
    API->>DB: INSERT rotated refresh_sessions row
    API-->>Web: 200 fresh cookies + token
    Web->>API: Retry original request once

    User->>Web: Sign Out
    Web->>API: POST /api/auth/logout
    API->>DB: SET revoked_at = NOW() on session
    API->>API: Close matching admin SSE streams
    API-->>Web: 200 ok=true, clear cookies
```

### Security Controls

- **Passwords:** `bcryptjs` cost `12`; rejected above `72` UTF-8 bytes so inputs are never silently truncated.
- **Session cookies:** `agh_session` (15-minute access JWT with required `sid` claim), `agh_refresh` (7-day opaque token stored only as SHA-256 hash in `refresh_sessions`), and non-sensitive `agh_has_session=1` hint cookie. Cookies use `HttpOnly`, `SameSite=Lax`, and `Secure` when `NODE_ENV=production`.
- **Guest booking tokens:** `POST /api/bookings` and `POST /api/bookings/lookup` issue a purpose-scoped JWT (`typ: "booking"`) passed via `X-Booking-Token`. Cross-purpose token use is rejected with `401`.
- **Ownership isolation:** Account bookings match strictly on `user_id = me.id`, preventing unverified email registration from taking over anonymous bookings.

## Real-Time SSE Communication

The API exposes two Server-Sent Events streams capped to protect server resources (`100` public clients, `50` admin clients). Events carry invalidation signals only; clients re-fetch authorized JSON from REST endpoints.

```mermaid
flowchart LR
    Mut["Booking / Room Mutation\n(post-COMMIT)"] --> Hub["events.hub.ts"]
    Hub -->|"availability.changed\nrooms.changed\n(zero PII)"| Pub["GET /api/events"]
    Hub -->|"bookings.changed\nstats.changed\nrooms.changed\naudit.changed"| Adm["GET /api/admin/events\n(admin only)"]
    Pub --> GuestUI["Home, Rooms, Detail, My Stays\n(silent refresh)"]
    Adm --> AdminUI["Admin Console\n(120ms coalesced Set refresh)"]
    Revoke["Logout / Logout-All / Password Change"] --> Hub
```

On transient disconnects or network errors, `frontend/src/hooks/useRealtimeEvents.ts` reconnects with bounded exponential backoff (`1s` to `15s`). Admin streams call `refreshAuthSessionStatus()` before reconnecting and stop only on confirmed `401` or `403`. On `SIGTERM`, active SSE streams close immediately while standard HTTP requests get a 5-second drain window before sockets close.

## Repository Folder Structure

```text
hotelbooking/
├── package.json              # Root scripts (dev, install:all, db:*, test, typecheck, build)
├── scripts/dev.mjs           # Runs API + Vite together with clean process-group shutdown
├── backend/
│   ├── .env.example
│   ├── src/
│   │   ├── app.ts            # Express app & middleware pipeline
│   │   ├── index.ts          # HTTP server & graceful SIGTERM shutdown
│   │   ├── config/env.ts     # Zod-validated environment configuration
│   │   ├── db/               # Pool (OID 1082 date parser), migrate, seed, setup, mappers
│   │   ├── middleware/       # Auth, RBAC, rate limits, validation, error handler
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
│   ├── public/images/        # Local WebP/PNG hotel photography & brand assets
│   └── src/
│       ├── components/       # Header, Footer, SearchBar, BookingForm, modals, logo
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

## Media Sources (`frontend/public/images/`)

All images are bundled locally so the app has zero runtime CDN dependencies.

- **Brand assets (`frontend/public/images/brand/`):** Original Aurelia Grand Hotel wordmark and AG monogram supplied for the project (dark and white transparent PNG/WebP variants).
- **Generated room photography (3 assets):** `room-single-quiet.png`, `room-single-courtyard.png`, and `room-double-classic.png` (plus WebP companions).
- **Sourced photography from Pexels (9 assets, verify current terms on the [Pexels License](https://www.pexels.com/license/) page):**
  - `hero-pool.png` (`#6507846`), `hero-lobby.png` (`#14011664`)
  - `exp-terrace.png` (`#29702293`), `exp-dining.png` (`#5864473`)
  - `room-double-garden.png` (`#34672503`), `room-deluxe-terrace.png` (`#210604`), `room-deluxe-panoramic.png` (`#37835990`), `room-suite-aurelia.png` (`#6467627`), `room-family-residence.png` (`#5774037`)
