# TASKS.md — 120-Minute Execution Plan

**Deadline:** 120 minutes | **Current State:** ALL PHASES COMPLETE & VERIFIED — live QA passed, screenshots captured, pushed to GitHub (`Arpita-245/hotelbooking`).

---

## Phase Timeline & Parallelism

| Phase | Window | Mode | Owner(s) | Status |
|---|---|---|---|---|
| **Phase 1 — Architecture & Orchestration** | `00–10m` | Sequential | Coordinator | ✅ Complete & approved (with security/UI refinements) |
| **Phase 2 — Parallel Build** | `10–60m` | **Parallel (5 streams)** | Agent 01 (`database/`), Agent 02 (`backend/src/`), Agent 03 (`frontend/`), Agent 04 (`backend/tests/`), Media (`frontend/public/images/`) | ✅ Complete |
| **Phase 3 — Integration, DB Tests & Browser QA** | `60–85m` | Coordinated | Agent 04 (`16/16` Vitest vs `hotel_booking_test`) + `browser` (5 breakpoints + E2E) | ✅ Complete |
| **Phase 4 — Code Review & Hardening** | `85–105m` | Audit → Fix | Agent 05 (DB, Backend, Frontend, Motion audits) → all `HIGH`/`MEDIUM` fixed | ✅ Complete |
| **Phase 5 — Brand Assets, Docs, Screenshots & Final Push** | `105–120m` | Parallel | Brand CSS-mask logo + monogram favicons + `README.md` + 8 `docs/screenshots/` | ✅ Complete |

---

## Task Checklist

### Phase 1 — Architecture & Orchestration
- [x] Inspect workspace and confirm Node `v20.20.0`, npm `10.8.2`, PostgreSQL `16.16` + `btree_gist 1.7`
- [x] Confirm native parallel subagent orchestration (`define_subagent` / `invoke_subagent`)
- [x] Register Agents 01–05
- [x] Create `AGENTS.md`, `ARCHITECTURE.md`, `TASKS.md`
- [x] Sync refined security/access contract (`X-Booking-Token`, protected `GET /api/bookings`, zero PII on public endpoints, reserved `frontend/public/images/`)

### Phase 2 — Active Parallel Streams

#### Agent 01 — Database Engineer (`database/`) ✅ COMPLETE
- [x] `database/schema.sql` (`btree_gist`, `rooms`, `users`, `bookings`, `EXCLUDE USING gist`, `CHECK`, generated `nights`, indexes, triggers)
- [x] `database/seed.sql` (8 realistic rooms matching `ARCHITECTURE.md` image paths + 4 non-overlapping sample bookings incl. 1 cancelled)
- [x] `database/verify.sql` (table counts, constraints, rolled-back overlap test proving `23P01`, back-to-back, cancel+rebook, `23514`, `23505`)
- [x] `database/README.md` (setup & verification commands)
- [x] Create `hotel_booking` & `hotel_booking_test` DBs, apply schema + seed (verified idempotent), run `verify.sql` — ALL PASS

#### Agent 02 — Backend Engineer (`backend/` excluding `backend/tests/`) ✅ COMPLETE
- [x] Scaffold `package.json`, `tsconfig.json`, `vitest.config.ts`, `.env.example`, create local `.env` (gitignored, mode `0600`), install deps
- [x] Core config, `pg` pool, idempotent `db/setup.ts` (runs `schema.sql`, `seed.sql`, seeds admin from env), mappers (OID 1082 dates), utils (`dates`, `reference`, `httpError`, `tokens`, `sql`)
- [x] Security middleware (`helmet`, `cors`, `express-rate-limit`, `cookie-parser`, Zod validator, auth/RBAC + `X-Booking-Token`, safe error handler)
- [x] Public endpoints: `GET /api/health`, `GET /api/rooms` (all filters + date availability), `GET /api/rooms/:id` (non-PII `bookedRanges`), `POST /api/bookings` (server-side total + `FOR UPDATE` + `SAVEPOINT` + `23P01 -> 409` + returns `bookingToken`), `POST /api/bookings/lookup`
- [x] Auth endpoints: `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`
- [x] Protected endpoints: `GET /api/bookings/mine`, `GET /api/bookings` (admin only), `GET /api/bookings/:idOrRef` (admin/owner/`X-Booking-Token`), `PATCH /api/bookings/:idOrRef/cancel`, `GET /api/admin/stats`, admin room CRUD (`POST`/`PATCH`/`DELETE /api/rooms`)
- [x] Verify `tsc --noEmit && npm run build && npm run db:setup` — ALL PASS

#### Agent 03 — Frontend & UI/UX Engineer (`frontend/` excluding `frontend/public/images/`) ✅ COMPLETE
- [x] Scaffold Vite + React + TS (strict + `noUncheckedIndexedAccess`) + Tailwind + React Router + `lucide-react` + `.env.example` + `/api` proxy
- [x] Editorial luxury design system (warm ivory `#FAF8F5`, charcoal `#1C1917`, champagne gold `#9A7237`/`#A8834A` + AA `brass-text: #825F2A`, `Playfair Display` + `Inter`)
- [x] `HomePage` (hero + interactive availability search + hotel story + highlights + featured rooms + location/contact)
- [x] `RoomsPage` (filters: type, price range, keyword, dates, guests) + `RoomDetailPage` (amenities, non-PII occupied dates, Book Now)
- [x] `BookPage` (booking form + sticky live price breakdown + error states) + `ConfirmationPage` (reference code, print receipt, cancel action via `bookingToken`)
- [x] `BookingsPage` (Find My Booking via ref + email, My Bookings when signed in, link/callout to protected Staff Management view)
- [x] `LoginPage` (sign in / register) + `AdminPage` (protected management view: all saved bookings w/ assignment fields, KPIs, room inventory CRUD + availability toggle)
- [x] Zero mock data; loading/empty/success/error states; mobile-first responsive; `tsc --noEmit && npm run build` — ALL PASS (`dist/` in 2.61s)

#### Media Generation (`image-generator` → `frontend/public/images/`)
- [ ] `hero-lobby.png`
- [ ] `room-single-quiet.png`
- [ ] `room-single-courtyard.png`
- [ ] `room-double-classic.png`
- [ ] `room-double-garden.png`
- [ ] `room-deluxe-terrace.png`
- [ ] `room-deluxe-panoramic.png`
- [ ] `room-suite-aurelia.png`
- [ ] `room-family-residence.png`

#### Agent 04 — Integration & QA Engineer (`backend/tests/`, `docs/screenshots/`, `README.md`) 🔄 Tests Passing
- [x] Author `backend/tests/api.test.ts` covering all required scenarios (success, invalid dates, invalid email, capacity, client price spoofing, overlap `409`, simultaneous `Promise.all` race booking, back-to-back checkout/check-in, cancel & rebook, unauthorized `401`/`403` access, DB persistence, public PII hygiene)
- [x] Execute tests against isolated `hotel_booking_test` — **15 / 15 PASS** (3.27s)
- [ ] Write concise interview-ready `README.md` + save real screenshots in `docs/screenshots/`

#### Agent 05 — Code Reviewer (read-only)
- [ ] Audit `database/`, `backend/src/`, and `frontend/src/` as each completes
- [ ] Report prioritized findings (`CRITICAL` / `HIGH` / `MEDIUM` / `LOW`) to Coordinator
