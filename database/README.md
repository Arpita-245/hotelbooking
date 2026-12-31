# Aurelia Grand Hotel — Database (`database/`)

PostgreSQL 16 schema, versioned additive migrations, idempotent seed data, local backup/restore guide, and constraint verification suite.

## Files

- `migrations/001_initial_schema.sql` — Baseline idempotent schema (`rooms`, `users`, `bookings`, `btree_gist` exclusion constraint, indexes, `updated_at` triggers).
- `migrations/002_phase7_engineering.sql` — Data-preserving Phase 7 migration adding `checked_in`/`checked_out` booking statuses (updating `bookings_no_overlap` to guard `status IN ('confirmed', 'checked_in')`), lifecycle timestamps, `users.phone` / `password_changed_at`, `refresh_sessions` revocation store, and `audit_logs`.
- `schema.sql` — Combined idempotent DDL matching the latest migrated schema (used by tests & fresh DBs; note that applying `schema.sql` directly leaves `schema_migrations` empty).
- `seed.sql` — Idempotent seed data for 8 rooms (`/images/*.png`) and 4 sample bookings (`AGH-2026-SEED01`..`AGH-2026-SEED04`). Never hardcodes admin passwords.
- `verify.sql` — Catalog checks plus rolled-back constraint & trigger tests (`23P01` on `confirmed` and `checked_in`, back-to-back `[)` ranges, cancel/check-out + rebook, `23514`, `23505`, `refresh_sessions` cascade, `audit_logs` set-null). Expects a freshly seeded database (8 rooms, `AGH-2026-SEED01` confirmed).

## Local PostgreSQL 16 Commands (Homebrew)

```bash
PSQL=/opt/homebrew/opt/postgresql@16/bin/psql
CREATEDB=/opt/homebrew/opt/postgresql@16/bin/createdb
PG_DUMP=/opt/homebrew/opt/postgresql@16/bin/pg_dump
PG_RESTORE=/opt/homebrew/opt/postgresql@16/bin/pg_restore

# 1. Create databases (once; database role must be allowed to install btree_gist)
$CREATEDB hotel_booking
$CREATEDB hotel_booking_test

# 2. Run versioned migrations + seed + admin upsert (from repo root)
npm run db:migrate
npm run db:seed
npm run db:setup   # runs migrations, seed, and admin upsert from backend/.env

# 3. Verify constraints safely (rolls back test writes; run on freshly seeded DB)
$PSQL -d hotel_booking -f database/verify.sql
```

## Local Backup & Restore

Stop active API connections before restoring over an existing database. Restoring `refresh_sessions` keeps previously issued refresh tokens valid until revoked or `JWT_SECRET` is rotated.

```bash
# Backup (compressed custom format, preserves schemas, sequences, constraints, and data)
mkdir -p backups
$PG_DUMP -Fc -h localhost -U "$USER" -d hotel_booking -f "backups/hotel_booking_$(date +%Y%m%d_%H%M%S).dump"

# Restore into a fresh database (atomic, fail fast on any error)
$CREATEDB hotel_booking_restore
$PG_RESTORE --no-owner --no-acl --single-transaction --exit-on-error -v -h localhost -U "$USER" -d hotel_booking_restore backups/<file>.dump

# Verify restored tables, extension, migrations, and row counts
$PSQL -h localhost -d hotel_booking_restore -c "\dx btree_gist" -c "\dt" \
  -c "SELECT 'rooms' AS t, count(*) FROM rooms UNION ALL SELECT 'users', count(*) FROM users UNION ALL SELECT 'bookings', count(*) FROM bookings UNION ALL SELECT 'refresh_sessions', count(*) FROM refresh_sessions UNION ALL SELECT 'audit_logs', count(*) FROM audit_logs UNION ALL SELECT 'schema_migrations', count(*) FROM schema_migrations;"
```

*(Never commit `backups/` or `*.dump` files containing real guest data; both are gitignored.)*
