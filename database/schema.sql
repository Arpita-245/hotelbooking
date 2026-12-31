-- Aurelia Grand Hotel — PostgreSQL 16 Schema (Idempotent DDL)
-- Matches migrations 001_initial_schema.sql + 002_phase7_engineering.sql
-- Pure SQL (no psql meta-commands) so Node pg can execute this directly.

BEGIN;

CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE TABLE IF NOT EXISTS schema_migrations (
    version VARCHAR(64) PRIMARY KEY,
    applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS rooms (
    id SERIAL PRIMARY KEY,
    name VARCHAR(120) NOT NULL CHECK (char_length(trim(name)) >= 2),
    room_type VARCHAR(40) NOT NULL CHECK (
        room_type IN ('Single', 'Double', 'Deluxe', 'Suite', 'Family')
    ),
    price_per_night NUMERIC(10, 2) NOT NULL CHECK (price_per_night > 0),
    description TEXT NOT NULL,
    image_url TEXT NOT NULL,
    max_guests SMALLINT NOT NULL CHECK (max_guests BETWEEN 1 AND 12),
    amenities TEXT[] NOT NULL DEFAULT '{}',
    is_available BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    full_name VARCHAR(120) NOT NULL CHECK (char_length(trim(full_name)) >= 2),
    email VARCHAR(255) NOT NULL CHECK (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
    password_hash TEXT NOT NULL,
    role VARCHAR(16) NOT NULL DEFAULT 'guest' CHECK (role IN ('guest', 'admin')),
    phone VARCHAR(40) NULL,
    password_changed_at TIMESTAMPTZ NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS bookings (
    id SERIAL PRIMARY KEY,
    reference_code VARCHAR(24) NOT NULL UNIQUE,
    room_id INTEGER NOT NULL REFERENCES rooms(id) ON DELETE RESTRICT,
    user_id INTEGER NULL REFERENCES users(id) ON DELETE SET NULL,
    customer_name VARCHAR(120) NOT NULL CHECK (char_length(trim(customer_name)) >= 2),
    customer_email VARCHAR(255) NOT NULL CHECK (customer_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
    check_in_date DATE NOT NULL,
    check_out_date DATE NOT NULL,
    guests SMALLINT NOT NULL CHECK (guests >= 1),
    nights INTEGER GENERATED ALWAYS AS (check_out_date - check_in_date) STORED,
    price_per_night_snapshot NUMERIC(10, 2) NOT NULL CHECK (price_per_night_snapshot > 0),
    total_amount NUMERIC(10, 2) NOT NULL CHECK (total_amount > 0),
    status VARCHAR(16) NOT NULL DEFAULT 'confirmed' CHECK (
        status IN ('confirmed', 'checked_in', 'checked_out', 'cancelled')
    ),
    special_requests TEXT NULL,
    checked_in_at TIMESTAMPTZ NULL,
    checked_out_at TIMESTAMPTZ NULL,
    cancelled_at TIMESTAMPTZ NULL,
    modified_at TIMESTAMPTZ NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT bookings_valid_dates CHECK (check_out_date > check_in_date),
    -- Half-open [) interval permits same-day checkout/check-in.
    -- Both confirmed and checked_in bookings block overlapping stays.
    CONSTRAINT bookings_no_overlap EXCLUDE USING gist (
        room_id WITH =,
        daterange(check_in_date, check_out_date, '[)') WITH &&
    ) WHERE (status IN ('confirmed', 'checked_in'))
);

CREATE TABLE IF NOT EXISTS refresh_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash TEXT NOT NULL UNIQUE,
    expires_at TIMESTAMPTZ NOT NULL,
    revoked_at TIMESTAMPTZ NULL,
    user_agent VARCHAR(255) NULL,
    ip_address VARCHAR(64) NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_used_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS audit_logs (
    id BIGSERIAL PRIMARY KEY,
    request_id VARCHAR(64) NULL,
    actor_user_id INTEGER NULL REFERENCES users(id) ON DELETE SET NULL,
    actor_role VARCHAR(16) NULL,
    action VARCHAR(80) NOT NULL,
    entity_type VARCHAR(40) NOT NULL,
    entity_id VARCHAR(64) NULL,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ---------------------------------------------------------------------------
-- Indexes
-- ---------------------------------------------------------------------------

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email_lower
    ON users (LOWER(email));

CREATE INDEX IF NOT EXISTS idx_rooms_filter
    ON rooms (is_available, room_type, price_per_night);

CREATE INDEX IF NOT EXISTS idx_bookings_room_dates
    ON bookings (room_id, check_in_date, check_out_date)
    WHERE status IN ('confirmed', 'checked_in');

CREATE INDEX IF NOT EXISTS idx_bookings_room_id_all
    ON bookings (room_id);

CREATE INDEX IF NOT EXISTS idx_bookings_check_in_date
    ON bookings (check_in_date);

CREATE INDEX IF NOT EXISTS idx_bookings_email_lower
    ON bookings (LOWER(customer_email));

CREATE INDEX IF NOT EXISTS idx_bookings_status_created
    ON bookings (status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_bookings_user_id
    ON bookings (user_id, created_at DESC)
    WHERE user_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_refresh_sessions_user_id
    ON refresh_sessions (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_refresh_sessions_active_expiry
    ON refresh_sessions (expires_at)
    WHERE revoked_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at
    ON audit_logs (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_audit_logs_entity
    ON audit_logs (entity_type, entity_id);

CREATE INDEX IF NOT EXISTS idx_audit_logs_actor
    ON audit_logs (actor_user_id)
    WHERE actor_user_id IS NOT NULL;

-- ---------------------------------------------------------------------------
-- updated_at Triggers
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;

CREATE OR REPLACE TRIGGER trg_rooms_set_updated_at
    BEFORE UPDATE ON rooms
    FOR EACH ROW
    EXECUTE FUNCTION set_updated_at();

CREATE OR REPLACE TRIGGER trg_users_set_updated_at
    BEFORE UPDATE ON users
    FOR EACH ROW
    EXECUTE FUNCTION set_updated_at();

CREATE OR REPLACE TRIGGER trg_bookings_set_updated_at
    BEFORE UPDATE ON bookings
    FOR EACH ROW
    EXECUTE FUNCTION set_updated_at();

COMMIT;
