-- Aurelia Grand Hotel — PostgreSQL 16 Schema (Idempotent DDL)
-- Contract source of truth: ARCHITECTURE.md Section 3
-- Note: Pure SQL (no psql meta-commands) so Node pg can execute this directly.

BEGIN;

CREATE EXTENSION IF NOT EXISTS btree_gist;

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

-- Kept in core schema; admin account is seeded from backend env vars (never SQL).
CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    full_name VARCHAR(120) NOT NULL CHECK (char_length(trim(full_name)) >= 2),
    email VARCHAR(255) NOT NULL CHECK (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
    password_hash TEXT NOT NULL,
    role VARCHAR(16) NOT NULL DEFAULT 'guest' CHECK (role IN ('guest', 'admin')),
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
        status IN ('confirmed', 'cancelled')
    ),
    special_requests TEXT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT bookings_valid_dates CHECK (check_out_date > check_in_date),
    -- Half-open [) interval permits same-day checkout/check-in.
    -- Partial WHERE clause frees dates immediately when a booking is cancelled.
    CONSTRAINT bookings_no_overlap EXCLUDE USING gist (
        room_id WITH =,
        daterange(check_in_date, check_out_date, '[)') WITH &&
    ) WHERE (status = 'confirmed')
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
    WHERE status = 'confirmed';

CREATE INDEX IF NOT EXISTS idx_bookings_email_lower
    ON bookings (LOWER(customer_email));

CREATE INDEX IF NOT EXISTS idx_bookings_status_created
    ON bookings (status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_bookings_user_id
    ON bookings (user_id, created_at DESC)
    WHERE user_id IS NOT NULL;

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
