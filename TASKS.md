# TASKS.md — Project Execution & Verification Status

**Project:** Aurelia Grand Hotel — Hotel Booking Management System  
**Repository:** `https://github.com/Arpita-245/hotelbooking` (`main`)  
**Current State:** **Phases 1–7 Complete & Pushed** (local-only, no external deployment).

---

## Phase Summary

| Phase | Scope | Status |
|---|---|---|
| **Phase 1 — Architecture & Orchestration** | Finalized stack (PostgreSQL 16 + `btree_gist`, Express/TS, React/Vite/TS, Zod, JWT), `AGENTS.md`, `ARCHITECTURE.md`, `TASKS.md`, refined security/privacy rules | Complete |
| **Phase 2 — Core Parallel Build** | `database/` schema + seed + verify, `backend/` REST API, `frontend/` coastal luxury editorial UI, local media PNG + WebP assets, Vitest integration suite | Complete |
| **Phase 3 — Integration, DB Verification & Browser QA** | `database/verify.sql`, live multi-viewport Chrome checks, E2E booking/cancel verification | Complete |
| **Phase 4 — Code Review, Brand Restoration & Targeted UI Fixes** | Parallel audits (DB, Backend, Frontend, Motion, Spacing), original transparent Aurelia Grand PNG/WebP logos with GSAP crossfade, flush ivory scrolled header with center capsule, unclipped 3-up desktop carousel | Complete |
| **Phase 5 — Security, Hardening & Assignment Compliance** | `TEST_DATABASE_URL` fail-closed, `pool.on('error')`, PG `22021` -> `400`, query-array & price-cap validation, bcrypt 72-byte UTF-8 check, `idx_bookings_user_id`, `safeNextPath` hardening, refreshed `docs/screenshots/`, `README.md` (`20/20` tests) | Complete |
| **Phase 6 — Production Performance, A11y & Code Quality** | Route code-splitting (`React.lazy`), split `vendor-gsap`/`vendor-framer` + lazy `lenis`, `hero-pool-mobile.webp`, right-sized brand WebPs, async Google Fonts, `robots.txt` + OG tags, `TRUST_PROXY`, pool timeouts, `Cache-Control: no-store`, `agh_has_session` hint cookie, terracotta focus rings & `>= 3:1` borders, Lighthouse Desktop **`98/100/100/100`**, Mobile **`81/100/100/100`** | Complete |
| **Phase 7 — Advanced Backend Engineering & Local DX** | Additive migrations `001` & `002` (zero data loss), `15m` access + rotating SHA-256 `7d` refresh sessions (`refresh_sessions`), `/profile`, password change, `logout-all`, booking modification & `confirmed`/`checked_in`/`checked_out`/`cancelled` lifecycle, `EXCLUDE USING gist` guarding `confirmed` + `checked_in`, zero-PII public & admin SSE, `audit_logs`, customer directory, sorting/pagination, formula-safe CSV export, OpenAPI `3.0.3` Swagger UI (`/api/docs`), structured JSON logs + `X-Request-Id`, root `npm run dev` (`scripts/dev.mjs`), **`23/23` Vitest tests**, clean-checkout build verified | Complete |

---

## Verified Checklist

### Database (`database/`)
- [x] `migrations/001_initial_schema.sql` & `migrations/002_phase7_engineering.sql` (additive, idempotent, applied to `hotel_booking` preserving all existing records)
- [x] `schema.sql`, `seed.sql`, `verify.sql` (all catalog, trigger, `23P01`, `[)` back-to-back, cancel+rebook, `23514`, and `23505` checks pass)
- [x] `database/README.md` with local `pg_dump` / `pg_restore` backup & restore commands

### Backend (`backend/`)
- [x] Clean layered architecture (`routes -> controller -> service -> repo`)
- [x] Structured JSON logging + `X-Request-Id` correlation + `Cache-Control: no-store`
- [x] Auth lifecycle: register, login, `15m` access JWT + `7d` rotating `refresh_sessions`, logout, `logout-all`, `/me`, `/profile`, password change, rate limiting
- [x] Booking engine: availability queries, transactional `FOR UPDATE` + `SAVEPOINT` + `23P01 -> 409`, integer-cent server pricing, `AGH-YYYY-XXXXXX` references, modify, check-in, check-out, cancel
- [x] Admin APIs: live KPIs & recent reservations, paginated/sorted bookings, customers, immutable `audit_logs`, formula-safe RFC 4180 CSV export
- [x] Real-time SSE: `GET /api/events` (zero PII) & `GET /api/admin/events` (admin-only)
- [x] OpenAPI `3.0.3` spec (`/api/docs/openapi.json`) & interactive Swagger UI (`/api/docs/`)
- [x] **`23/23`** Vitest + Supertest integration tests passing against `hotel_booking_test`

### Frontend (`frontend/`) & Media (`frontend/public/images/`)
- [x] Coastal luxury editorial theme (`porcelain`, `chalk`, `limestone`, `sand`, `ocean`, `terracotta`, `bronze`, `Cormorant Garamond` + `Plus Jakarta Sans`)
- [x] Original transparent Aurelia Grand wordmark & monogram assets (PNG + right-sized WebP) with GSAP crossfade and favicon suite
- [x] 12 local landscape photos in both `.png` and `.webp` + `hero-pool-mobile.webp`
- [x] Routes: `/`, `/rooms`, `/rooms/:id`, `/book`, `/confirmation/:referenceCode`, `/bookings`, `/login`, `/profile`, `/admin`, `*` (lazy-loaded non-home routes)
- [x] Single-flight `401 -> /api/auth/refresh -> retry`, SSE live sync hook, `ModifyBookingModal`, 4-status `StatusBadge`, 4-tab `AdminPage`
- [x] `typecheck`, `tsconfig.node.json`, `vite build`, `EM_DASH_COUNT=0`, `LOCALSTORAGE_COUNT=0`, clean-checkout `npm ci && npm run build` all pass

### Docs & Verification Artifacts
- [x] `README.md` with architecture, API reference, local `npm run dev` commands, interview talking points, and deployment notes
- [x] 8 refreshed screenshots in `docs/screenshots/`
- [x] Remaining honest notes: Chrome remote debugging was cancelled (final Phase 7 `AGH-2027-K4H5SM` cancellation completed via real local REST API with audit trail); mobile Lighthouse Performance is `81` (CSR SPA mount cost under Slow 4G CPU throttling); `zod 3->4` / `react-router 6->7` npm advisories intentionally left unforced; no external deployment per user instruction.
