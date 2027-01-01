# Database Design

Aurelia Grand Hotel uses **PostgreSQL 16** with the `btree_gist` extension. PostgreSQL was chosen over SQLite for native half-open `daterange` types, GiST exclusion constraints, concurrent transactional safety, generated columns, and strict check constraints.

## Entity Relationship Diagram

```mermaid
erDiagram
    rooms ||--o{ bookings : "has (ON DELETE RESTRICT)"
    users ||--o{ bookings : "owns optional (ON DELETE SET NULL)"
    users ||--o{ refresh_sessions : "holds (ON DELETE CASCADE)"
    users ||--o{ audit_logs : "acts optional (ON DELETE SET NULL)"

    rooms {
        serial id PK
        varchar_120 name
        varchar_40 room_type
        numeric_10_2 price_per_night
        text description
        text image_url
        smallint max_guests
        text_arr amenities
        boolean is_available
        timestamptz created_at
        timestamptz updated_at
    }

    users {
        serial id PK
        varchar_120 full_name
        varchar_255 email
        varchar_40 phone
        text password_hash
        varchar_16 role
        timestamptz password_changed_at
        timestamptz created_at
        timestamptz updated_at
    }

    bookings {
        serial id PK
        varchar_24 reference_code UK
        integer room_id FK
        integer user_id FK
        varchar_120 customer_name
        varchar_255 customer_email
        date check_in_date
        date check_out_date
        smallint guests
        integer nights "GENERATED STORED"
        numeric_10_2 price_per_night_snapshot
        numeric_10_2 total_amount
        varchar_16 status
        text special_requests
        timestamptz checked_in_at
        timestamptz checked_out_at
        timestamptz cancelled_at
        timestamptz modified_at
        timestamptz created_at
        timestamptz updated_at
    }

    refresh_sessions {
        uuid id PK
        integer user_id FK
        text token_hash UK
        timestamptz expires_at
        timestamptz revoked_at
        varchar_255 user_agent
        varchar_64 ip_address
        timestamptz created_at
        timestamptz last_used_at
    }

    audit_logs {
        bigserial id PK
        varchar_64 request_id
        integer actor_user_id FK
        varchar_16 actor_role
        varchar_80 action
        varchar_40 entity_type
        varchar_64 entity_id
        jsonb metadata
        timestamptz created_at
    }

    schema_migrations {
        varchar_64 version PK
        timestamptz applied_at
    }
```

## Key Constraints and Integrity Guarantees

| Table / Constraint | Definition | Purpose |
|---|---|---|
| `rooms.room_type` | `IN ('Single', 'Double', 'Deluxe', 'Suite', 'Family')` | Keeps catalog categories deterministic. |
| `rooms.max_guests` | `BETWEEN 1 AND 12` | Prevents impossible capacity definitions. |
| `bookings.room_id` | `REFERENCES rooms(id) ON DELETE RESTRICT` | Preserves historical stays; staff pause rooms via `is_available = FALSE`. |
| `bookings.user_id` | `NULL REFERENCES users(id) ON DELETE SET NULL` | Supports anonymous bookings and preserves receipts if accounts are deleted. |
| `bookings.nights` | `GENERATED ALWAYS AS (check_out_date - check_in_date) STORED` | Prevents stored night count drift. |
| `bookings.price_per_night_snapshot` | `NUMERIC(10,2) CHECK (> 0)` | Keeps historical booking receipts immutable after room rate edits. |
| `bookings_valid_dates` | `CHECK (check_out_date > check_in_date)` | Blocks zero-length or reversed stays. |
| `bookings_status_check` | `IN ('confirmed', 'checked_in', 'checked_out', 'cancelled')` | Restricts booking states to the defined lifecycle. |
| `bookings_no_overlap` | `EXCLUDE USING gist (room_id WITH =, daterange(check_in_date, check_out_date, '[)') WITH &&) WHERE (status IN ('confirmed', 'checked_in'))` | Atomically blocks double-booking across concurrent requests while allowing same-day check-out/check-in and instant rebooking on cancel or check-out. |
| `idx_users_email_lower` | `UNIQUE (LOWER(email))` | Enforces case-insensitive unique emails. |
| `refresh_sessions.token_hash` | `UNIQUE` | Stores SHA-256 hashes only; raw refresh tokens never touch disk. |
| `trg_*_set_updated_at` | `BEFORE UPDATE` trigger on `rooms`, `users`, `bookings` | Maintains accurate `updated_at` timestamps automatically. |

## Indexes

- `idx_rooms_filter` on `rooms (is_available, room_type, price_per_night)` supports catalog filtering.
- `idx_bookings_room_dates` partial index on `bookings (room_id, check_in_date, check_out_date) WHERE status IN ('confirmed', 'checked_in')` mirrors the overlap guard for availability lookups.
- `idx_bookings_email_lower` supports case-insensitive guest lookup.
- `idx_bookings_status_created` and `idx_bookings_check_in_date` support admin filtering and sorting.
- `idx_bookings_user_id` partial index supports `GET /api/bookings/mine`.
- `idx_refresh_sessions_user_id` and partial `idx_refresh_sessions_active_expiry` support revocation checks.
- `idx_audit_logs_created_at`, `idx_audit_logs_entity`, and partial `idx_audit_logs_actor` support admin audit trail filtering.

## Versioned Migrations

Migrations live in `database/migrations/` and are executed by `backend/src/db/migrate.ts`:

1. `001_initial_schema.sql`: Baseline idempotent schema (`rooms`, `users`, `bookings`, `btree_gist`, triggers, indexes).
2. `002_phase7_engineering.sql`: Additive, data-preserving upgrade adding `users.phone`, `users.password_changed_at`, booking lifecycle columns (`checked_in_at`, `checked_out_at`, `cancelled_at`, `modified_at`), `checked_in`/`checked_out` statuses, updated `bookings_no_overlap` constraint, `refresh_sessions`, and `audit_logs`.

Each migration runs under a PostgreSQL advisory lock (`42081701`) inside a single transaction with `INSERT INTO schema_migrations` committed atomically alongside the DDL. Failed rollbacks destroy the pool client to avoid returning a broken session.

`database/schema.sql` mirrors the latest combined schema for fresh test databases. `database/seed.sql` inserts 8 rooms and 4 sample bookings (`AGH-2026-SEED01` to `AGH-2026-SEED04`) idempotently with zero hardcoded admin passwords.

## Backup and Restore

For full `pg_dump` and `pg_restore` instructions and `verify.sql` notes, see [database/README.md](../database/README.md).
