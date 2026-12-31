# Aurelia Grand Hotel — Database (`database/`)

PostgreSQL 16 schema, idempotent seed data, and constraint verification suite matching `ARCHITECTURE.md` Section 3 & Section 5.

## Files

- `schema.sql` — Idempotent DDL (`BEGIN ... COMMIT`, pure SQL with no `psql` meta-commands so Node's `pg` driver can execute it directly).
- `seed.sql` — Idempotent seed data for all 8 rooms (`/images/*.png`) and 4 deterministic bookings (`AGH-2026-SEED01`..`AGH-2026-SEED04`, dates relative to `CURRENT_DATE`). Does **not** seed admin passwords (handled by backend `setup.ts` via env vars).
- `verify.sql` — Read-only catalog checks plus rolled-back constraint/trigger tests (overlap rejection `23P01`, back-to-back `[)` allowance, cancel + rebook, `check_out_date > check_in_date`, case-insensitive unique email, and `updated_at` trigger).

## Schema Highlights

- **Extension:** `btree_gist` enables combining scalar equality (`room_id WITH =`) and range overlap (`daterange(...) WITH &&`) inside a GiST exclusion constraint.
- **Double-booking guard (`bookings_no_overlap`):**
  ```sql
  EXCLUDE USING gist (
      room_id WITH =,
      daterange(check_in_date, check_out_date, '[)') WITH &&
  ) WHERE (status = 'confirmed')
  ```
  - Half-open `[)` range lets one guest check out on the same day another checks in.
  - Partial `WHERE (status = 'confirmed')` immediately frees dates upon cancellation.
- **Pricing & dates:** `NUMERIC(10, 2)` for `price_per_night`, `price_per_night_snapshot`, and `total_amount`; `DATE` stay bounds; stored generated column `nights = (check_out_date - check_in_date)`.
- **Data integrity:** `CHECK` constraints for room types, guest capacity (`1..12`), positive money values, non-blank names, email syntax, valid date order, and booking/user statuses.
- **Indexes & triggers:** Unique case-insensitive `idx_users_email_lower`, composite/partial indexes for filtering and availability lookup, and shared `set_updated_at()` `BEFORE UPDATE` triggers (`CREATE OR REPLACE TRIGGER`) on `rooms`, `users`, and `bookings`.

## Local PostgreSQL 16 Commands (Homebrew)

```bash
PSQL=/opt/homebrew/opt/postgresql@16/bin/psql
CREATEDB=/opt/homebrew/opt/postgresql@16/bin/createdb

# 1. Create databases (once)
$CREATEDB hotel_booking
$CREATEDB hotel_booking_test

# 2. Apply schema + seed to dev/demo DB (idempotent)
$PSQL -d hotel_booking -v ON_ERROR_STOP=1 -f database/schema.sql
$PSQL -d hotel_booking -v ON_ERROR_STOP=1 -f database/seed.sql

# 3. Apply schema only to isolated test DB (tests seed/clean their own rows)
$PSQL -d hotel_booking_test -v ON_ERROR_STOP=1 -f database/schema.sql

# 4. Run constraint & rollback verification suite
$PSQL -d hotel_booking -f database/verify.sql
```

> **Note:** On macOS/Linux where `psql` is already on `PATH`, replace `$PSQL` / `$CREATEDB` with `psql` / `createdb`.
