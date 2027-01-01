# Testing and Verification

All automated tests run against an isolated PostgreSQL test database so development records in `hotel_booking` are never modified or truncated.

## Automated Integration Suite (`Vitest + Supertest`)

```bash
# Run from repository root
npm test

# Or run explicitly against an isolated test DB
TEST_DATABASE_URL="postgresql://localhost:5432/hotel_booking_test" npm --prefix backend test
```

### Safety Guards

Before executing any `TRUNCATE`, `backend/tests/api.test.ts` verifies:
1. `TEST_DATABASE_URL` is distinct from `DATABASE_URL` (throws immediately if equal).
2. Both `TEST_DATABASE_URL` and PostgreSQL's `SELECT current_database()` contain `test`.

### Latest Verified Results (`30 / 30 PASS`, `4.00s`)

Verified against freshly migrated isolated PostgreSQL database `hotel_booking_patch_test`:

| Test Group | Count | Coverage |
|---|---|---|
| 1. Health check & security headers | 1 | `GET /api/health`, Helmet headers, CORS origin |
| 2. Public rooms catalog, filters & PII hygiene | 4 | Available-only default, filters, invalid date queries, non-PII `bookedRanges` |
| 3. Booking creation, validation & server-side pricing | 3 | `AGH-` reference, `bookingToken`, validation rejections, spoofed price ignored |
| 4. Overlap prevention, concurrency & `[)` ranges | 3 | All overlap geometries (`409`), 5-way `Promise.all` race (`1 × 201, 4 × 409`), back-to-back stays |
| 5. Cancellation, rebooking & DB persistence | 1 | `X-Booking-Token` cancel, double-cancel `409 ALREADY_CANCELLED`, rebook same dates |
| 6. Auth, booking lookup, RBAC & admin management | 4 | `/me` auth, duplicate email, RBAC, email-takeover prevention, `ROOM_HAS_BOOKINGS` |
| 7. Phase 5 security & validation regressions | 4 | Null bytes (`22021`), query arrays, `>72`-byte bcrypt, expired/tampered/cross-purpose JWTs, `413`, unsafe `imageUrl`, exact cent math |
| 8. Phase 7/8 lifecycle, patch & OpenAPI regressions | 10 | Refresh rotation & revocation, profile/password change, room search bounds (`-1..1` -> `400`, `0..31` -> `400`, `0..30` -> `200`), early check-in `409`, expired stay edit `400` / check-in `409`, check-in overlap blocking, check-out release, CSV formula neutralization + headers + audit log, OpenAPI `3.0.3` (`26` paths), concurrent refresh race `[200, 401]`, `INVALID_CREDENTIALS`, malformed URI `400`, missing-`sid` JWT `401`, `logout-all` `ok: true` |

## Database Constraint Verification

Run `database/verify.sql` against a freshly seeded database (all test writes execute inside a rolled-back transaction):

```bash
psql -d hotel_booking -f database/verify.sql
```

Verified checks cover 8 seed rooms, `SQLSTATE 23P01` overlaps on both `confirmed` and `checked_in`, `[)` back-to-back stays, cancel/check-out date release, `23514` date/status check constraints, `23505` case-insensitive email and `token_hash` uniqueness, `refresh_sessions` `ON DELETE CASCADE`, and `audit_logs` `ON DELETE SET NULL`.

## Type Checks, Production Builds, and Static Guards

```bash
npm run typecheck
npx --prefix frontend tsc -p frontend/tsconfig.node.json --noEmit
npm run build
```

Verified checks:
- Backend `tsc --noEmit` and `tsc -p tsconfig.json`: **PASS**
- Frontend `tsconfig.app.json`, `tsconfig.node.json`, and `vite build` (`26` chunks): **PASS**
- Zero em dashes in `frontend/src` and `frontend/index.html`: **PASS**
- Zero `localStorage` business data in `frontend/src`: **PASS**
- `scripts/dev.mjs` detached process-group `SIGTERM` shutdown on isolated port: **PASS**

## Browser and End-to-End Verification

- **Live E2E API & recovery harness (`23/23 PASS` on isolated `hotel_booking_qa_final`):** Guest and admin journeys, 5-way race, modification preserving rate snapshot, check-in/out KPI parity with raw SQL, CSV export, audit logs, public/admin SSE streams, `SIGTERM` restart persistence, and logout revocation.
- **Headless Chrome CDP workflow checks:** Verified `/rooms` past-date and >30-night inline banners, hero `SearchBar` 30-night guard, `ModifyBookingModal` past-stay notice, `AdminPage` `Check In` disabled state outside `[checkInDate, checkOutDate)`, and `/staff/login` wrong-password, guest-rejection, and admin-redirect flows at `1440x900`, `768x1024`, and `390x844` with zero horizontal overflow.

## Performance Results (Lighthouse, Gzipped `frontend/dist`)

Measured post-redesign (baseline `a383bc8`) against Phase 6:

| Metric | Desktop | Mobile |
|---|---|---|
| Performance | `99` (was `98`) | `82` (was `81`) |
| Accessibility | `100` | `100` |
| Best Practices | `100` | `100` |
| SEO | `100` | `100` |
| FCP / LCP | `0.4s / 0.9s` | `2.0s / 4.7s` |
| TBT / CLS | `0ms / 0` | `0ms / 0` |

Note: Later UI edits (`Cormorant Garamond` weight `500`, `eager` on the `/book` preview image, and the `/staff/login` split redesign) preserved the same 26-chunk build without adding JavaScript dependencies; Lighthouse was not re-run after those edits.
