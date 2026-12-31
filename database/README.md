# Aurelia Grand Hotel — Database (`database/`)

PostgreSQL 16 schema, versioned additive migrations, idempotent seed data, local backup/restore guide, and constraint verification suite.

## Files

- `migrations/001_initial_schema.sql` — Baseline idempotent schema (`rooms`, `users`, `bookings`, `btree_gist` exclusion constraint, indexes, `updated_at` triggers).
- `migrations/002_phase7_engineering.sql` — Data-preserving Phase 7 migration adding `checked_in`/`checked_out` booking statuses (updating `bookings_no_overlap` to guard `status IN ('confirmed', 'checked_in')`), lifecycle timestamps, `users.phone` / `password_changed_at`, `refresh_sessions` revocation store, and `audit_logs`.
- `schema.sql` — Combined idempotent DDL matching the latest migrated schema (used by tests & fresh DBs).
- `seed.sql` — Idempotent seed data for 8 rooms (`/images/*.png`) and 4 sample bookings (`AGH-2026-SEED01`..`AGH-2026-SEED04`). Never hardcodes admin passwords.
- `verify.sql` — Catalog checks plus rolled-back constraint & trigger tests (`23P01`, back-to-back `[)` ranges, cancel + rebook, `23514`, `23505`).

## Local PostgreSQL 16 Commands (Homebrew)

```bash
PSQL=/opt/homebrew/opt/postgresql@16/bin/psql
CREATEDB=/opt/homebrew/opt/postgresql@16/bin/createdb
PG_DUMP=/opt/homebrew/opt/postgresql@16/bin/pg_dump
PG_RESTORE=/opt/homebrew/opt/postgresql@16/bin/pg_restore

# 1. Create databases (once)
$CREATEDB hotel_booking
$CREATEDB hotel_booking_test

# 2. Run versioned migrations + seed + admin upsert (from repo root)
npm run db:migrate
npm run db:seed
npm run db:setup   # runs migrations, seed, and admin upsert from backend/.env

# 3. Verify constraints safely (rolls back test writes)
$PSQL -d hotel_booking -f database/verify.sql
```

## Local Backup & Restore

```bash
# Backup (compressed custom format, preserves schemas, sequences, constraints, and data)
$PG_DUMP -Fc -h localhost -d hotel_booking -f backups/hotel_booking_$(date +%Y%m%d_%H%M%S).dump

# Restore into a fresh database
$CREATEDB hotel_booking_restore
$PG_RESTORE --no-owner --no-acl -h localhost -d hotel_booking_restore backups/<file>.dump

# Verify restored row counts
$PSQL -h localhost -d hotel_booking_restore -c "\dt" -c "SELECT count(*) FROM bookings;"
```

*(Never commit `backups/*.dump` files containing real guest data.)*
