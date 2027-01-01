# FINAL QA REPORT — Aurelia Grand Hotel

**Date:** 2027-01-01  
**Repository:** `https://github.com/Arpita-245/hotelbooking.git` (`main`, post-redesign baseline `a383bc8`, QA baseline `910f68b` + backend patch)  
**Phase:** Phase 8 — Final Comprehensive Quality Assurance (Post Coastal Redesign)  
**Environment:** Local-only macOS (`PostgreSQL 16.16` + `btree_gist 1.7`, `Node.js v20.20.0`, `React 18 + Vite 6 + TypeScript`)  
**Dev Database Preservation:** Verified intact before and after all QA (`hotel_booking`: `rooms=8`, `users=2`, `bookings=7`, `audit_logs=4`, `refresh_sessions=1`, `schema_migrations=2`).

---

## 1. Executive Verdict

**PASS — Ready for Submission (Local-Only, Zero Critical Defects)**

- **0 CRITICAL** defects across UI/UX, guest journey, admin dashboard, backend/DB reliability, security, and assignment compliance audits (5 parallel read-only specialist QA agents + Agent 6 Lighthouse audit).
- **Batch 1 (14 Backend & Dev Ops files)** and **Batch 2 (17 Frontend, test & documentation files)** resolved the confirmed HIGH, MEDIUM, and polish defects discovered in post-redesign QA, verified with passing automated tests, strict TypeScript checks, production builds, process-group shutdown testing, and visual screenshot inspection.
- **Backend Patch Applied (`hotelbooking-backend.patch`):** Cleanly applied 5 booking lifecycle & date validation fixes (preserving newer Batch 1 regression assertions in `api.test.ts` and `(current status: ...)` detail on locked check-in errors), aligned 4 affected frontend workflows (`SearchBar`, `RoomsPage`, `ModifyBookingModal`, `AdminPage`), updated `openapi.ts` and `README.md`, and verified **30 / 30** tests against an isolated PostgreSQL database (`hotel_booking_patch_test`).
- **Clean-checkout installation test (`CLEAN_INSTALL_FINAL_QA=PASS`)** and **23/23 live end-to-end tests** passed against isolated PostgreSQL databases (`hotel_booking_qa_final` and `hotel_booking_qa_final_test`, both removed after QA).
- **All 11 screenshots in `docs/screenshots/`** were freshly re-captured against the coastal luxury redesign, including the **real populated `/admin` dashboard** (`06-admin-management.png`), scrolled flush header + center capsule (`08-scrolled-capsule.png`), redesigned `/bookings` (`09-my-stays.png`), `/login` (`10-guest-login.png`), and `/staff/login` (`11-staff-login.png`).
- **All mandatory and optional features** from the 5-page assignment PDF are **MET**. Remaining non-blocking items are documented honestly in Section 8.

---

## 2. Actual Test & Verification Results

### 2.1 Automated Integration Tests (`Vitest + Supertest` against `hotel_booking_test`)

| Suite | Result | Details |
|---|---|---|
| `npm --prefix backend test` | **30 / 30 PASS** (`4.00s` isolated `hotel_booking_patch_test`) | Health/headers/CORS, public rooms PII hygiene, filters & invalid dates, booking creation & spoofed-price defense, 5-way concurrent race (`1 × 201, 4 × 409`), back-to-back `[)` stays, cancel + rebook, auth/RBAC/lookup/email-takeover defense, Phase 5 regressions (`22021`, `>72`-byte bcrypt, JWT expiry/cross-purpose, `413`/`400`), Phase 7 lifecycle/modify/check-in/out/stats/customers/audit/CSV/OpenAPI, **Phase 8 + Batch 1 regressions** (concurrent refresh rotation `[200, 401]`, `INVALID_CREDENTIALS`, `?page[]=2 -> 400`, `/api/rooms/%E0%A4%A -> 400` with `requestId`, atomic cancel audit log, missing-`sid` JWT rejected `401`, `booking.exported_csv` audit log row written, `logout-all` returning `ok: true`, `X-Export-Row-Count`, `X-Export-Truncated`, OpenAPI `26` paths + `refreshCookieAuth`), **and 6 new backend-patch tests** (room search day `-1..1` → `400`, `0..31` → `400`, `0..30` → `200`, early check-in rejected `409` leaving status `confirmed`, expired stay edit rejected `400`, expired stay check-in rejected `409`). |

### 2.2 Type-Checks, Builds & Static Guards

| Check | Result |
|---|---|
| `npm --prefix backend run typecheck` (`tsc --noEmit`) | **PASS** (0 errors) |
| `npm --prefix backend run build` (`tsc -p tsconfig.json`) | **PASS** |
| `npm --prefix frontend run typecheck` (`tsconfig.app.json`) | **PASS** (0 errors) |
| `npx --prefix frontend tsc -p frontend/tsconfig.node.json --noEmit` | **PASS** (0 errors) |
| `npm --prefix frontend run build` (`vite build`) | **PASS** (`1.55s`, 26 chunks) |
| Em-dash check (`frontend/src`, `frontend/index.html`) | **PASS** (`EM_DASH_COUNT=0`) |
| `localStorage` check (`frontend/src`) | **PASS** (`LOCALSTORAGE_COUNT=0`) |
| `scripts/dev.mjs` isolated shutdown check (port `4099`) | **PASS** (`DEV_SCRIPT_4099_UP_BEFORE=true UP_AFTER=false`) |

### 2.3 Clean Installation Test (Fresh Clone + Isolated Databases)

Cloned `origin/main` (`a383bc8`) into `/tmp/agh-final-qa-clean` against isolated `hotel_booking_qa_final` and `hotel_booking_qa_final_test` (cleaned up afterwards):

- `npm run install:all`: **PASS**
- `npm run db:migrate`: **PASS** (`001_initial_schema.sql`, `002_phase7_engineering.sql`)
- `npm run db:seed` (×2 idempotent): **PASS**
- `npm run db:setup`: **PASS**
- `database/verify.sql`: **PASS** (`12/12` checks — seed math, `23P01` overlaps on `confirmed` & `checked_in`, `[)` back-to-back, cancel/check-out release, `23514` date/status checks, `23505` email & token hash uniqueness, `ON DELETE CASCADE` / `SET NULL`)
- `npm run typecheck`, `npm run build` (26 chunks), `npm test` (`24/24 PASS`, `3.99s`): **PASS** (`CLEAN_INSTALL_FINAL_QA=PASS`)

### 2.4 Live End-to-End API & Recovery Verification (`hotel_booking_qa_final`, `:4097`)

**23 / 23 PASS:** Admin login, guest register, SSE RBAC (`guest -> 403`), room search, 5-way race (`[201, 409, 409, 409, 409]`), spoofed total ignored (`$537` server total), PostgreSQL row persistence, modify 3 → 4 nights (`$716`), admin price hike preserving historical rate snapshot, check-in (`occupiedRooms=1`), check-out, stats matching raw PostgreSQL SQL (`bookings=5`, `revenue=$3,576`), cancel, formula-safe CSV export + headers, audit logs (`9` entries), zero-PII public SSE, admin SSE, `SIGTERM` restart persistence, and logout + token revocation (`401`).

### 2.5 Lighthouse Production Performance Audit (Gzipped `frontend/dist`)

Measured by Agent 6 after the coastal luxury UI/UX redesign (`a383bc8`), compared against Phase 6 baseline:

| Metric | Desktop (Phase 6 → Post-Redesign) | Mobile (Phase 6 → Post-Redesign) |
|---|---|---|
| Performance | `98 → 99` | `81 → 82` |
| Accessibility | `100 → 100` | `100 → 100` |
| Best Practices | `100 → 100` | `100 → 100` |
| SEO | `100 → 100` | `100 → 100` |
| FCP | `0.4s → 0.4s` | `2.1s → 2.0s` |
| LCP | `1.1s → 0.9s` | `4.7s → 4.7s` |
| TBT | `0ms → 0ms` | `30ms → 0ms` |
| CLS | `0.001 → 0` | `0 → 0` |
| Speed Index | `0.4s` | `2.0s` |

*(Batch 2 added `Cormorant Garamond` weight `500` and `eager` on the single `/book` preview image with zero new JS dependencies and unchanged 26-chunk bundle structure; Lighthouse was not re-run after Batch 2.)*

---

## 3. Bugs Discovered & Fixes Applied

### Post-Redesign QA Fix Batch 1 (Backend & Dev Tooling — 14 files)
| Area | Fix Applied |
|---|---|
| `scripts/dev.mjs` | Spawned detached process groups (`!isWindows`), signaled `-child.pid`, guarded `exitCode`/`signalCode`, added 4s `SIGKILL` fallback and `SIGHUP` handler so shutting down `npm run dev` never leaves orphaned `api` or `vite` processes (`DEV_SCRIPT_4099_UP_BEFORE=true UP_AFTER=false`). |
| `backend/package.json` | Moved `@types/swagger-ui-express` to `devDependencies`. |
| `backend/src/index.ts` | Moved `server.closeAllConnections?.()` into a 5s `drainTimer` so in-flight bookings finish cleanly on `SIGTERM` (SSE streams still close immediately). |
| `backend/src/utils/tokens.ts` & `backend/src/middleware/auth.ts` | Required non-empty `sid` in `verifySessionToken` and removed legacy `if (!user.sessionId)` revocation bypass (verified with `401` regression test). |
| `backend/src/middleware/rateLimit.ts` & `backend/src/modules/auth/auth.routes.ts` | Added `requestId` to `429` JSON payloads and introduced `refreshRateLimiter` (`120/15m/IP`) for `/api/auth/refresh`. |
| `backend/src/modules/events/events.hub.ts` & `events.routes.ts` | Guarded `writeSse` and heartbeat on `writableEnded || destroyed`, tracked `{ res, userId, sessionId }` on `adminClients`, removed unused `customers.changed`, added `requestId` on `503` cap, and added `closeAdminEventClientsForSession` / `closeAdminEventClientsForUser`. |
| `backend/src/modules/auth/auth.controller.ts` & `auth.service.ts` | Recorded `auth.login_succeeded` and `auth.logout` audit logs, closed matching admin SSE streams on `logoutSession` / `logoutAllSessions` / `changePassword`, and moved `bcrypt.compare` outside `BEGIN ... FOR UPDATE` in `changePassword` using optimistic CAS (`WHERE id = $2 AND password_hash = $3`). |
| `backend/src/modules/admin/admin.controller.ts` | Recorded `booking.exported_csv` audit log (`rowCount`, `totalMatching`, `truncated`, `statusFilter`, zero PII) and emitted `audit.changed`. |
| `backend/src/modules/docs/openapi.ts` | Fixed `POST /api/auth/logout-all` response schema (`loggedOut` → `ok`). |
| `backend/src/db/migrate.ts` | Added `destroyed` flag, called `db.release(true)` on failed `ROLLBACK`, and rethrew errors cleanly. |

### Post-Redesign QA Fix Batch 2 (Frontend, Tests & Docs — 17 files)
| Area | Fix Applied |
|---|---|
| `frontend/index.html` | Added weight `500` to `Cormorant Garamond` Google Fonts stylesheet (`0,300;0,400;0,500;1,300;1,400`). |
| `frontend/src/components/StatusBadge.tsx` | Added optional `compact?: boolean` prop for tight summary cards. |
| `frontend/src/components/Layout.tsx` | Aligned `pt-[70px]` → `pt-[72px]`, updated `/admin` title to `Staff Portal`, and added `/staff/login` route title. |
| `frontend/src/components/Navbar.tsx` | Added `overflow-y-auto` on mobile drawer, `accountTriggerRef` focus restore on `Escape`, blur-out dropdown dismissal, `ArrowDown`/`ArrowUp` menu keyboard nav, and champagne focus ring when `inverted`. |
| `frontend/src/components/BookingForm.tsx` | Refreshed signed-in sessions via `refreshAuthSessionStatus()` before `createBooking` so expired 15m tokens never silently orphan stays as `user_id = NULL`; cleared `requestedRoomMissing` when switching rooms; cleared field/form errors on edit; added `eager` on preview image; updated `"02 / Guest Ledger"` → `"02 / Guest Details"`. |
| `frontend/src/components/ModifyBookingModal.tsx` | Replaced undefined `text-terracotta-dark` → `text-cancelled-ink`, added `max-h-[90vh] overflow-y-auto`, swapped `saving` dep for `savingRef` (prevents focus steal during save), defaulted `maxGuests` fallback to `booking.guests`, and focused first input field. |
| `frontend/src/components/RoomFormModal.tsx` | Rounded close button (`rounded-lg`), aligned client `imageUrl` validation with backend `rooms.schema.ts`, and updated `"Inventory Ledger"` → `"Room Inventory"`. |
| `frontend/src/components/BookingReceipt.tsx` | Rounded `Cancel Reservation` button (`rounded-xl`) matching adjacent coastal buttons. |
| `frontend/src/context/AuthContext.tsx` | Caught logout network errors inside `logout()` so local session state clears reliably; added `; Secure` when clearing `agh_has_session` on HTTPS. |
| `frontend/src/lib/api.ts` & `frontend/src/hooks/useRealtimeEvents.ts` | Added `refreshAuthSessionStatus()` (`'ok' | 'unauthorized' | 'error'`) so admin SSE reconnects keep retrying with bounded backoff on transient network/5xx errors and only halt on confirmed `401`/`403`; removed unused `customers.changed` listener. |
| `frontend/src/pages/HomePage.tsx` | Aligned `h-[70px]` / `scroll-mt-[70px]` → `72px`, ignored silent SSE errors, added `immediateRender: false` on `gsap.from` reveals, and rounded Chapter 02/04 controls (`rounded-xl`). |
| `frontend/src/pages/RoomDetailPage.tsx` | Updated hero image cap `max-h-[44vh]` → `max-h-[540px]` and hid Retry button on invalid numeric IDs. |
| `frontend/src/pages/BookingsPage.tsx` | Fixed `via-ocean/68` → `via-ocean/70`, wrapped signed-in lookup bar in `<form onSubmit>` with `type="submit"`, passed `autoPrint: true` on `Print Receipt`, cleared un-tokenized `foundBooking` on logout, and enforced `6–24` char reference length. |
| `frontend/src/pages/ConfirmationPage.tsx` | Handled `location.state.autoPrint` once via guarded ref and cleared route state after invoking `window.print()`. |
| `frontend/src/pages/LoginPage.tsx` | Redirected already-authenticated users, cleared banner error on field edit, synced `?mode=` with `setSearchParams`, and wired `aria-controls` / `role="tabpanel"`. |
| `frontend/src/pages/StaffLoginPage.tsx` | Redirected already-authenticated admins to `/admin`, swapped `bg-[#102A44]` → `bg-ocean-surface` (champagne focus ring), raised placeholder/footer contrast, added `maxLength={128}`, and wrapped rejection `logout()` in `try/catch`. |
| `frontend/src/pages/AdminPage.tsx` | Accumulated SSE event types in a `Set` ref so `audit.changed` never clobbers `bookings.changed`/`rooms.changed`; removed `&& !silent` in `finally` blocks; fixed StrictMode-safe debounce pagination resets; inset search icon (`left-3.5 pl-10`); switched recent grid to `md:grid-cols-2 xl:grid-cols-5` + `compact` badges; hid `Audit Logs` count until loaded; added `ArrowLeft`/`ArrowRight`/`Home`/`End` tab nav; filtered rows out after status changes when `statusFilter` is active; sorted rooms by `pricePerNight ASC, id ASC` after create/edit; relabeled `confirmedCount` from `"active"` to `"confirmed"`. |
| `backend/tests/api.test.ts` & `README.md` | Added 3 Batch 1 regression assertions (missing-`sid` JWT `401`, `booking.exported_csv` audit log, `logout-all` `ok: true`); synced `README.md` (`24/24` tests, `WHERE (status IN ('confirmed', 'checked_in'))`, `db:setup` migrations, `/staff/login`, 11 screenshots). |

*(Earlier Phase 8 fixes — atomic `oldTokenHash` refresh rotation, transactional `registerGuest`/`changePassword`/`checkIn`/`checkOut`/`cancel`, `INVALID_CREDENTIALS`, `503`/`504`/`URIError`/query-array mapping, SSE caps, advisory-locked migrations, OpenAPI `3.0.3`, CSV headers, `verify.sql` Phase 7 checks, and `.gitignore` backups — all remain intact.)*

### Backend Patch Review & Lifecycle/Date Fixes (`hotelbooking-backend.patch` — 3 patched + 6 aligned files)
| File | Change & Verification |
|---|---|
| `backend/src/modules/bookings/bookings.service.ts` | (1) `modifyBookingByIdOrRef`: enforced `nextCheckIn < todayUtc` unconditionally (`400 VALIDATION_ERROR`), rejecting edits to expired/started stays even when only updating guests/notes/check-out. (2) `checkInBooking`: moved status check inside `BEGIN` under `lockBookingForUpdate` (eliminating check-in vs edit/cancel race) and required UTC today within `[check_in_date, check_out_date)` (`409 INVALID_STATUS_TRANSITION`). Preserved `(current status: ...)` detail when `current` exists. |
| `backend/src/modules/rooms/rooms.schema.ts` | `listRoomsQuerySchema`: rejected `checkIn < getTodayUtcDateString()` (`400`) and `diffDaysUtc(checkIn, checkOut) > MAX_STAY_NIGHTS` (`30` nights, `400`). |
| `backend/tests/api.test.ts` | Refused `DATABASE_URL === TEST_DATABASE_URL` (explicit throw instead of silently deleting `DATABASE_URL`), defaulted unused `DATABASE_URL` safely, updated lifecycle check-in test dates to `futureDate(0..4)`, and added 6 tests (`30/30 PASS` against isolated `hotel_booking_patch_test`). Batch 1 regression tests preserved intact (did not overwrite from `.zip`). |
| `backend/src/modules/docs/openapi.ts` | Documented UTC `checkIn >= today` and 30-night cap on `GET /api/rooms`, resulting `checkInDate >= today` on `PATCH /api/bookings/{idOrRef}`, and `FOR UPDATE` + `[checkInDate, checkOutDate)` rule on `PATCH /api/bookings/{idOrRef}/check-in`. |
| `frontend/src/components/SearchBar.tsx` | Added client-side 30-night maximum check matching `/api/rooms` (`CHECK_SEARCHBAR_31NIGHTS=PASS`). |
| `frontend/src/pages/RoomsPage.tsx` | Added `hasPastCheckIn` and `hasExcessiveStay` inline validation + empty states for direct URL searches (`CHECK_ROOMS_PAST=PASS`, `CHECK_ROOMS_31NIGHTS=PASS`). |
| `frontend/src/components/ModifyBookingModal.tsx` | Aligned `min={today}` and `checkInDate < today` validation with backend rule and added an inline notice when a stay's check-in date is in the past (`pastNotice: true` in Chrome CDP). |
| `frontend/src/pages/AdminPage.tsx` | Disabled `Check In` outside `[checkInDate, checkOutDate)` (UTC) with explanatory tooltip (`nowEnabled: true, futDisabled: true, pstDisabled: true` in Chrome CDP). |
| `README.md` | Updated integration test count (`24/24` → `30/30`) and listed the new UTC/stay-window test coverage. |

---

## 4. Dependency Security Audit (`npm audit`)

Previously recorded against lockfiles (`--omit=dev` and full trees; major upgrades deferred intentionally outside QA bug fixes):

| Package Scope | Counts | Details & Remediation |
|---|---|---|
| Backend (`--omit=dev`) | **1 high** (`0 critical, 0 moderate`) | `zod` `<4.6.6` (`GHSA-mrhx-c7xc-m3w5`). Fix requires semver-major `zod@4.6.7`. |
| Backend (all, incl. devDeps) | **7 total** (`3 critical, 1 high, 3 moderate`) | Above `zod` plus 6 advisories strictly in `vitest@2.1.9` dev test-runner chain. Fix requires semver-major `vitest@4.1.12`. |
| Frontend (prod & all) | **2 total** (`1 high, 1 moderate`) | `react-router` / `react-router-dom` 6.x. Fix requires semver-major `react-router-dom@7.18.8`. |

---

## 5. Assignment Compliance Matrix (Original 5-Page PDF)

| Category | Requirement | Status | Primary Evidence |
|---|---|---|---|
| **Mandatory Frontend** | Home page displaying hotel info | **MET** | `HomePage.tsx`, `docs/screenshots/01-home-desktop.png` |
| **Mandatory Frontend** | Available rooms with name, image, price, description | **MET** | `RoomsPage.tsx`, `RoomCard.tsx`, `docs/screenshots/02-rooms-filtered.png` |
| **Mandatory Frontend** | `Book Now` button | **MET** | `RoomCard.tsx` (`spread`), `RoomDetailPage.tsx` *(Home gallery uses `View room` → `/rooms/:id`)* |
| **Mandatory Frontend** | Booking form (name, email, room, check-in, check-out, guests) | **MET** | `BookPage.tsx`, `BookingForm.tsx`, `docs/screenshots/04-booking-form.png` |
| **Mandatory Frontend** | Booking confirmation after submission | **MET** | `ConfirmationPage.tsx`, `BookingReceipt.tsx`, `docs/screenshots/05-confirmation.png` |
| **Mandatory Backend** | Fetch available rooms REST API | **MET** | `GET /api/rooms`, `GET /api/rooms/:id` (zero PII) |
| **Mandatory Backend** | Submit bookings API | **MET** | `POST /api/bookings` (transactional + `23P01` guard) |
| **Mandatory Backend** | Retrieve booking details APIs | **MET** | `GET /api/bookings/:idOrRef`, `POST /api/bookings/lookup`, `/mine`, `GET /api/bookings` |
| **Mandatory Backend** | Basic validation | **MET** | Zod schemas + PG error mapping + `400`/`413` handling |
| **Mandatory Backend** | Server-side total from nights × price | **MET** | `bookings.service.ts` integer-cent math + `price_per_night_snapshot` |
| **Mandatory Database** | PostgreSQL with `>= 2` tables (`Rooms`, `Bookings`) & required columns | **MET** | 6 tables (`rooms`, `users`, `bookings`, `refresh_sessions`, `audit_logs`, `schema_migrations`) |
| **Mandatory Booking Mgmt** | Display all saved bookings (ID, customer, room, dates, total) | **MET** | `AdminPage.tsx` Bookings tab, `docs/screenshots/06-admin-management.png` |
| **Optional (7/7)** | User registration & login | **MET** | `auth.*` + `refresh_sessions` + `/login` + `/profile` + `/staff/login` |
| **Optional (7/7)** | Search & filter rooms by price/type/dates | **MET** | `RoomFilters.tsx`, `GET /api/rooms` |
| **Optional (7/7)** | Booking cancellation | **MET** | `PATCH /api/bookings/:idOrRef/cancel` |
| **Optional (7/7)** | Admin dashboard (rooms & bookings) | **MET** | `AdminPage.tsx` (Bookings, Rooms, Customers, Audit Logs, CSV) |
| **Optional (7/7)** | Prevent double booking for overlapping dates | **MET** | PG `EXCLUDE USING gist` (`bookings_no_overlap` on `confirmed` + `checked_in`) |
| **Optional (7/7)** | Booking confirmation with reference number | **MET** | `AGH-YYYY-XXXXXX` with collision-retry savepoint + Copy button |
| **Optional (7/7)** | Responsive mobile-friendly design | **MET** | Responsive grids, mobile drawer, `docs/screenshots/07-home-mobile.png` |
| **Submission** | Working source code & GitHub repo link | **MET** | `https://github.com/Arpita-245/hotelbooking.git` |
| **Submission** | Database schema & README setup instructions | **MET** | `database/`, `README.md` (synced with `30/30` tests, migrations, `/staff/login`, 11 shots) |
| **Submission** | Screenshots of the application | **MET** | **11 freshly captured coastal redesign PNGs** in `docs/screenshots/` |
| **Submission** | Deployment link *(optional: "if possible")* | **OPTIONAL / LOCAL** | Local-only per project requirement; deploy steps in `README.md` |
| **Evaluation** | Design, React, Backend, SQL, Validation, Explainability | **5 MET / 1 INTERVIEW** | Live verbal explanation during interview cannot be verified statically |

---

## 6. Refreshed Screenshots Inventory (`docs/screenshots/`)

All 11 PNGs were freshly captured on `2027-01-01` against the coastal redesign + Batch 2 build using headless Chrome (and CDP for scroll/lazy-image settling) backed by isolated `hotel_booking_qa_final`:

| File | Viewport | Description | Status |
|---|---|---|---|
| `01-home-desktop.png` | `1440×900` | Coastal hero with original white logo and 50/50 straddling availability bar | Verified |
| `02-rooms-filtered.png` | `1440×900` | Filtered Deluxe rooms index with rounded pill filters and coastal card | Verified |
| `03-room-detail.png` | `1440×900` | Room detail view (`max-h-[540px]` photo) with specs & sticky reservation box | Verified |
| `04-booking-form.png` | `1440×900` | Booking form (`02 / Guest Details`) with live estimate & crisp preview image | Verified |
| `05-confirmation.png` | `1440×900` | Populated reservation receipt (`AGH-2026-SEED01`) from `hotel_booking_qa_final` | Verified |
| `06-admin-management.png` | `1440×900` | **Logged-in populated Admin Console** (`Total Rooms 8/8`, `Confirmed 3`, `Active Revenue $3,576`, 5-up recent cards, bookings table, `AUDIT LOGS`) | Verified |
| `07-home-mobile.png` | `500×900` | Mobile coastal hero & stacked availability search bar *(see Section 8 #1)* | Verified |
| `08-scrolled-capsule.png` | `1440×900` | Full-width flush ivory header, top hairline, center capsule, outlined `Sign In`, 3-up unclipped residence cards | Verified |
| `09-my-stays.png` | `1440×900` | Redesigned two-column `/bookings` (guest lookup + photographic account card) | Verified |
| `10-guest-login.png` | `1440×900` | Dedicated 50/50 split coastal `/login` experience | Verified |
| `11-staff-login.png` | `1440×900` | Dedicated dark navy `/staff/login` portal with champagne accent & improved contrast | Verified |

---

## 7. Local Startup Instructions

```bash
# 1. Install dependencies
npm run install:all

# 2. Configure backend/.env (from backend/.env.example) and frontend/.env
#    Ensure PostgreSQL 16 databases hotel_booking and hotel_booking_test exist

# 3. Run versioned migrations, seed data, and initialize admin user from backend/.env
npm run db:setup

# 4. Run API (:4000), Web (:5173), and Swagger UI (:4000/api/docs) together
npm run dev
```

*(Backup/restore instructions live in [`database/README.md`](database/README.md).)*

---

## 8. Remaining Limitations & Honest Notes

1. **macOS headless Chrome minimum width (`500px`):** `--window-size=390,844` crops a 500px-wide layout on macOS headless Chrome, so `07-home-mobile.png` was captured honestly at `500×900`. Narrow breakpoints (`320px`, `375px`, `390px`) rely on responsive CSS rules inspected statically (and no fixed-width overflow rules were introduced).
2. **Mobile Lighthouse LCP (`4.7s`, Perf `82`):** Accessibility, Best Practices, and SEO all hit `100` on both desktop and mobile; desktop Performance is `99` (`LCP 0.9s`). Mobile LCP is bounded by simulated slow-4G hero photography decoding (`hero-pool-mobile.webp`).
3. **Semver-major `npm audit` items:** `zod` (3.x → 4.x), `react-router-dom` (6.x → 7.x), and dev-only `vitest` (2.x → 4.x) require breaking major upgrades intentionally deferred outside QA.
4. **No live external deployment:** Intentionally local-only per Phase 7/8 instructions; deployment instructions are documented in `README.md`.
5. **Minor non-blocking engineering backlog:** No periodic purge job for expired `refresh_sessions`, no `Idempotency-Key` replay on `POST /api/bookings` timeouts, `GET /api/bookings` without `page`/`limit` stays unbounded for backwards compatibility (UI always passes `limit=15`), and `totalCustomers` counts registered `role='guest'` accounts only.
