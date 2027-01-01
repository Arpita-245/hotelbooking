# TASKS.md: Project Execution & Verification Status

**Project:** Aurelia Grand Hotel Booking Management System  
**Repository:** `https://github.com/Arpita-245/hotelbooking` (`main`)  
**Current State:** **Complete and submission-ready** (local-only, no external deployment). See [README.md](README.md) and `docs/` for current documentation.

---

## Completed Scope

- **Database (`database/`):**
  - [x] Versioned additive migrations `001_initial_schema.sql` and `002_phase7_engineering.sql` tracked in `schema_migrations` under advisory lock `42081701`
  - [x] `schema.sql`, idempotent `seed.sql` (8 rooms, 4 sample bookings, no hardcoded admin password), and `verify.sql` (`12/12` checks pass)
  - [x] `bookings_no_overlap` GiST exclusion constraint on half-open `daterange(..., '[)')` for `WHERE (status IN ('confirmed', 'checked_in'))`
  - [x] `database/README.md` with local `pg_dump` / `pg_restore` backup & restore instructions
- **Backend (`backend/`):**
  - [x] Modular Express + TypeScript API (`routes -> controller -> service -> repo`) with Zod validation, structured JSON logs, `X-Request-Id`, Helmet, CORS allowlist, and rate limiters
  - [x] Auth lifecycle: register, login (dummy-hash timing check), `15m` access JWT (mandatory `sid`), `7d` rotating SHA-256 `refresh_sessions` with atomic `oldTokenHash` predicate, revocation, `/me`, `/profile`, CAS password change, `logout-all`
  - [x] Booking engine: live availability (UTC `checkIn >= today`, max `30` nights), server-side integer-cent pricing + immutable `price_per_night_snapshot`, `AGH-YYYY-XXXXXX` codes with `SAVEPOINT` retry, transactional modify (rejects expired `checkInDate < todayUtc`), locked `check-in` stay-window guard (`[checkInDate, checkOutDate)` UTC), `check-out`, and `cancel`
  - [x] Admin APIs: live KPIs, paginated/sorted bookings, customers, immutable `audit_logs`, formula-safe RFC 4180 CSV export (`X-Export-Row-Count`, `X-Export-Truncated`, non-PII `booking.exported_csv` audit entry)
  - [x] Real-time SSE: `/api/events` (zero PII) & `/api/admin/events` (admin-only, session-bound termination, `503` caps), graceful `SIGTERM` 5-second drain
  - [x] OpenAPI `3.0.3` Swagger UI (`/api/docs/`) and JSON (`/api/docs/openapi.json`, `26` paths)
  - [x] `backend/package-lock.json` synchronized with `backend/package.json` (`@types/swagger-ui-express` and transitive `@types/*` marked `dev: true`)
  - [x] **`30/30`** Vitest + Supertest integration tests passing against isolated PostgreSQL
- **Frontend (`frontend/`):**
  - [x] Coastal luxury design system (`#0B1F33` Midnight Navy, `#126A70` Coastal Teal, `#F6F9FB` Porcelain, `#FFFFFF` Chalk, `#EAF2F5` Mist, `#C6A875` Muted Champagne, `#475569` Slate Text)
  - [x] Original Aurelia Grand Hotel transparent PNG/WebP wordmark and monogram assets with GSAP crossfade and favicon suite
  - [x] Full routes: `/`, `/rooms`, `/rooms/:id`, `/book`, `/confirmation/:referenceCode`, `/bookings` (two-column My Stays), `/login` (split guest auth), `/staff/login` (55/45 split staff portal), `/profile`, `/admin` (4-tab console), `*`
  - [x] Single-flight `401 -> /api/auth/refresh -> retry` (`refreshAuthSessionStatus`), pre-submit auth refresh on `BookingForm`, `Set`-coalesced SSE refresh on `AdminPage`, UTC stay-window & 30-night parity on `SearchBar`, `RoomsPage`, `ModifyBookingModal`, `AdminPage`
  - [x] Lighthouse (post-redesign gzipped `frontend/dist`): Desktop `99/100/100/100`, Mobile `82/100/100/100`
- **Documentation & Submission:**
  - [x] Polished `README.md` with two-column visible screenshot gallery (`13` screenshots incl. `390x844` mobile, room management, booking management, redesigned `/staff/login`)
  - [x] Focused developer docs: `docs/{ARCHITECTURE,DATABASE,API,SETUP,TESTING,BOOKING_FLOW}.md`
  - [x] `FINAL_QA_REPORT.md` with compliance matrix, test evidence, and honest limitations (local-only, mobile LCP `4.7s`, deferred semver-major `npm audit` items, minor backlog)
