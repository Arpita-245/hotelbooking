-- Migration 002: Phase 7 Advanced Backend Engineering (Additive & Data-Preserving)
-- Adds checked_in/checked_out lifecycle, refresh_sessions revocation store,
-- audit_logs, and user profile metadata without deleting or resetting existing records.

BEGIN;

-- 1. User profile & security fields
ALTER TABLE users
    ADD COLUMN IF NOT EXISTS phone VARCHAR(40) NULL,
    ADD COLUMN IF NOT EXISTS password_changed_at TIMESTAMPTZ NULL;

-- 2. Booking lifecycle timestamps
ALTER TABLE bookings
    ADD COLUMN IF NOT EXISTS checked_in_at TIMESTAMPTZ NULL,
    ADD COLUMN IF NOT EXISTS checked_out_at TIMESTAMPTZ NULL,
    ADD COLUMN IF NOT EXISTS cancelled_at TIMESTAMPTZ NULL,
    ADD COLUMN IF NOT EXISTS modified_at TIMESTAMPTZ NULL;

-- Backfill cancelled_at cleanly for previously cancelled stays
UPDATE bookings
SET cancelled_at = COALESCE(cancelled_at, updated_at)
WHERE status = 'cancelled' AND cancelled_at IS NULL;

-- 3. Expand booking status domain while preserving existing rows ('confirmed', 'cancelled')
ALTER TABLE bookings
    DROP CONSTRAINT IF EXISTS bookings_status_check;

ALTER TABLE bookings
    ADD CONSTRAINT bookings_status_check CHECK (
        status IN ('confirmed', 'checked_in', 'checked_out', 'cancelled')
    );

-- 4. Update exclusion constraint & partial index so checked_in ALSO blocks overlaps
ALTER TABLE bookings
    DROP CONSTRAINT IF EXISTS bookings_no_overlap;

ALTER TABLE bookings
    ADD CONSTRAINT bookings_no_overlap EXCLUDE USING gist (
        room_id WITH =,
        daterange(check_in_date, check_out_date, '[)') WITH &&
    ) WHERE (status IN ('confirmed', 'checked_in'));

DROP INDEX IF EXISTS idx_bookings_room_dates;
CREATE INDEX idx_bookings_room_dates
    ON bookings (room_id, check_in_date, check_out_date)
    WHERE status IN ('confirmed', 'checked_in');

CREATE INDEX IF NOT EXISTS idx_bookings_room_id_all
    ON bookings (room_id);

CREATE INDEX IF NOT EXISTS idx_bookings_check_in_date
    ON bookings (check_in_date);

-- 5. Refresh token & revocable session store (stores SHA-256 hash only, never raw tokens)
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

CREATE INDEX IF NOT EXISTS idx_refresh_sessions_user_id
    ON refresh_sessions (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_refresh_sessions_active_expiry
    ON refresh_sessions (expires_at)
    WHERE revoked_at IS NULL;

-- 6. Immutable audit log table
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

CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at
    ON audit_logs (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_audit_logs_entity
    ON audit_logs (entity_type, entity_id);

CREATE INDEX IF NOT EXISTS idx_audit_logs_actor
    ON audit_logs (actor_user_id)
    WHERE actor_user_id IS NOT NULL;

COMMIT;
