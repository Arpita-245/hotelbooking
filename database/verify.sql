-- Aurelia Grand Hotel — Database Verification & Constraint Suite
-- Run against a freshly seeded database:
--   /opt/homebrew/opt/postgresql@16/bin/psql -d hotel_booking -f database/verify.sql
-- Safe on seeded databases: all mutation tests run inside BEGIN ... ROLLBACK.

\set ON_ERROR_STOP on

\echo '=== 1. Extension ==='
SELECT extname, extversion
FROM pg_extension
WHERE extname = 'btree_gist';

\echo '=== 2. Tables & Row Counts ==='
SELECT 'rooms' AS table_name, COUNT(*) AS row_count FROM rooms
UNION ALL
SELECT 'users', COUNT(*) FROM users
UNION ALL
SELECT 'bookings', COUNT(*) FROM bookings
UNION ALL
SELECT 'bookings (confirmed)', COUNT(*) FROM bookings WHERE status = 'confirmed'
UNION ALL
SELECT 'bookings (checked_in)', COUNT(*) FROM bookings WHERE status = 'checked_in'
UNION ALL
SELECT 'bookings (checked_out)', COUNT(*) FROM bookings WHERE status = 'checked_out'
UNION ALL
SELECT 'bookings (cancelled)', COUNT(*) FROM bookings WHERE status = 'cancelled'
UNION ALL
SELECT 'refresh_sessions', COUNT(*) FROM refresh_sessions
UNION ALL
SELECT 'audit_logs', COUNT(*) FROM audit_logs
UNION ALL
SELECT 'schema_migrations', COUNT(*) FROM schema_migrations;

\echo '=== 3. Key Constraints ==='
SELECT
    conrelid::regclass AS table_name,
    conname AS constraint_name,
    contype AS constraint_type,
    pg_get_constraintdef(oid) AS definition
FROM pg_constraint
WHERE conrelid IN (
    'rooms'::regclass,
    'users'::regclass,
    'bookings'::regclass,
    'refresh_sessions'::regclass,
    'audit_logs'::regclass
)
ORDER BY conrelid::regclass::text, contype, conname;

\echo '=== 4. Indexes ==='
SELECT tablename, indexname, indexdef
FROM pg_indexes
WHERE schemaname = 'public'
  AND tablename IN ('rooms', 'users', 'bookings', 'refresh_sessions', 'audit_logs')
ORDER BY tablename, indexname;

\echo '=== 5. Triggers ==='
SELECT
    tgrelid::regclass AS table_name,
    tgname AS trigger_name,
    pg_get_triggerdef(oid) AS definition
FROM pg_trigger
WHERE NOT tgisinternal
  AND tgrelid IN ('rooms'::regclass, 'users'::regclass, 'bookings'::regclass)
ORDER BY tgrelid::regclass::text, tgname;

\echo '=== 6. Seeded Data Integrity Check ==='
DO $$
DECLARE
    v_rooms INTEGER;
    v_bookings INTEGER;
    v_bad_totals INTEGER;
    v_overlap_confirmed_cancelled INTEGER;
BEGIN
    SELECT COUNT(*) INTO v_rooms FROM rooms;
    SELECT COUNT(*) INTO v_bookings FROM bookings;

    IF v_rooms <> 8 THEN
        RAISE EXCEPTION 'FAIL: expected 8 rooms, found %', v_rooms;
    END IF;

    IF v_bookings < 4 THEN
        RAISE EXCEPTION 'FAIL: expected at least 4 seeded bookings, found %', v_bookings;
    END IF;

    SELECT COUNT(*) INTO v_bad_totals
    FROM bookings
    WHERE nights <> (check_out_date - check_in_date)
       OR total_amount <> ROUND(price_per_night_snapshot * nights, 2);

    IF v_bad_totals > 0 THEN
        RAISE EXCEPTION 'FAIL: found % booking(s) with inconsistent nights/total_amount', v_bad_totals;
    END IF;

    SELECT COUNT(*) INTO v_overlap_confirmed_cancelled
    FROM bookings b1
    JOIN bookings b2
      ON b1.room_id = b2.room_id
     AND b1.status = 'confirmed'
     AND b2.status = 'cancelled'
     AND daterange(b1.check_in_date, b1.check_out_date, '[)')
         && daterange(b2.check_in_date, b2.check_out_date, '[)');

    IF v_overlap_confirmed_cancelled < 1 THEN
        RAISE EXCEPTION 'FAIL: expected at least 1 cancelled booking overlapping a confirmed booking';
    END IF;

    RAISE NOTICE 'PASS [seed]: 8 rooms, % bookings, nights/totals exact, cancelled overlap present (%)',
        v_bookings, v_overlap_confirmed_cancelled;
END $$;

\echo '=== 7. Rolled-Back Constraint, Lifecycle & Trigger Tests ==='
BEGIN;

DO $$
DECLARE
    v_room_id INTEGER;
    v_room_price NUMERIC(10, 2);
    v_ci DATE;
    v_co DATE;
    v_single_id INTEGER;
    v_single_price NUMERIC(10, 2);
    v_rebook_id INTEGER;
    v_old_updated TIMESTAMPTZ;
    v_new_updated TIMESTAMPTZ;
    v_user_id INTEGER;
    v_audit_id BIGINT;
    v_audit_actor INTEGER;
    v_session_count INTEGER;
BEGIN
    SELECT b.room_id, r.price_per_night, b.check_in_date, b.check_out_date
    INTO v_room_id, v_room_price, v_ci, v_co
    FROM bookings b
    JOIN rooms r ON r.id = b.room_id
    WHERE b.reference_code = 'AGH-2026-SEED01'
      AND b.status = 'confirmed';

    IF v_room_id IS NULL THEN
        RAISE EXCEPTION 'FAIL: seed booking AGH-2026-SEED01 not found in confirmed status';
    END IF;

    -- Test (a): Overlapping confirmed booking must raise exclusion_violation (23P01)
    BEGIN
        INSERT INTO bookings (
            reference_code, room_id, customer_name, customer_email,
            check_in_date, check_out_date, guests,
            price_per_night_snapshot, total_amount, status
        ) VALUES (
            'AGH-2026-VRFYA', v_room_id, 'Overlap Test Guest', 'overlap@example.com',
            v_ci + 1, v_co + 1, 2,
            v_room_price, ROUND(v_room_price * ((v_co + 1) - (v_ci + 1)), 2), 'confirmed'
        );
        RAISE EXCEPTION 'FAIL [a]: overlapping confirmed booking was NOT rejected!';
    EXCEPTION
        WHEN exclusion_violation THEN
            RAISE NOTICE 'PASS [a]: overlapping confirmed booking rejected with SQLSTATE %', SQLSTATE;
    END;

    -- Test (b): Back-to-back reservation starting on check_out_date must succeed ([) interval)
    INSERT INTO bookings (
        reference_code, room_id, customer_name, customer_email,
        check_in_date, check_out_date, guests,
        price_per_night_snapshot, total_amount, status
    ) VALUES (
        'AGH-2026-VRFYB', v_room_id, 'Back To Back Guest', 'b2b@example.com',
        v_co, v_co + 2, 2,
        v_room_price, ROUND(v_room_price * 2, 2), 'confirmed'
    );
    RAISE NOTICE 'PASS [b]: back-to-back booking (% -> %) accepted', v_co, v_co + 2;

    -- Test (c): Cancel a temporary booking and rebook the exact same room + dates
    SELECT id, price_per_night
    INTO v_single_id, v_single_price
    FROM rooms
    WHERE name = 'Quiet Atelier Single';

    INSERT INTO bookings (
        reference_code, room_id, customer_name, customer_email,
        check_in_date, check_out_date, guests,
        price_per_night_snapshot, total_amount, status
    ) VALUES (
        'AGH-2026-VRFYC1', v_single_id, 'First Guest', 'first@example.com',
        CURRENT_DATE + 40, CURRENT_DATE + 43, 1,
        v_single_price, ROUND(v_single_price * 3, 2), 'confirmed'
    )
    RETURNING updated_at INTO v_old_updated;

    UPDATE bookings
    SET status = 'cancelled',
        cancelled_at = NOW(),
        updated_at = NOW() - INTERVAL '1 hour'
    WHERE reference_code = 'AGH-2026-VRFYC1'
    RETURNING updated_at INTO v_new_updated;

    IF v_new_updated <> v_old_updated THEN
        RAISE EXCEPTION 'FAIL [trigger]: updated_at trigger did not reset timestamp to NOW()';
    END IF;

    INSERT INTO bookings (
        reference_code, room_id, customer_name, customer_email,
        check_in_date, check_out_date, guests,
        price_per_night_snapshot, total_amount, status
    ) VALUES (
        'AGH-2026-VRFYC2', v_single_id, 'Rebook Guest', 'rebook@example.com',
        CURRENT_DATE + 40, CURRENT_DATE + 43, 1,
        v_single_price, ROUND(v_single_price * 3, 2), 'confirmed'
    )
    RETURNING id INTO v_rebook_id;

    RAISE NOTICE 'PASS [c]: cancel + rebook exact same dates accepted (id=%)', v_rebook_id;

    -- Test (c2): checked_in blocks overlaps (23P01), checked_out releases dates
    UPDATE bookings
    SET status = 'checked_in', checked_in_at = NOW()
    WHERE id = v_rebook_id;

    BEGIN
        INSERT INTO bookings (
            reference_code, room_id, customer_name, customer_email,
            check_in_date, check_out_date, guests,
            price_per_night_snapshot, total_amount, status
        ) VALUES (
            'AGH-2026-VRFYCI', v_single_id, 'Overlap CheckedIn Guest', 'overlap-ci@example.com',
            CURRENT_DATE + 41, CURRENT_DATE + 44, 1,
            v_single_price, ROUND(v_single_price * 3, 2), 'confirmed'
        );
        RAISE EXCEPTION 'FAIL [c2]: overlapping checked_in booking was NOT rejected!';
    EXCEPTION
        WHEN exclusion_violation THEN
            RAISE NOTICE 'PASS [c2]: checked_in blocks overlapping booking with SQLSTATE %', SQLSTATE;
    END;

    UPDATE bookings
    SET status = 'checked_out', checked_out_at = NOW()
    WHERE id = v_rebook_id;

    INSERT INTO bookings (
        reference_code, room_id, customer_name, customer_email,
        check_in_date, check_out_date, guests,
        price_per_night_snapshot, total_amount, status
    ) VALUES (
        'AGH-2026-VRFYCO', v_single_id, 'After Checkout Guest', 'after-co@example.com',
        CURRENT_DATE + 40, CURRENT_DATE + 43, 1,
        v_single_price, ROUND(v_single_price * 3, 2), 'confirmed'
    );
    RAISE NOTICE 'PASS [c3]: checked_out releases dates for rebooking';

    -- Test (d1): Equal check_in_date and check_out_date must fail CHECK (23514)
    BEGIN
        INSERT INTO bookings (
            reference_code, room_id, customer_name, customer_email,
            check_in_date, check_out_date, guests,
            price_per_night_snapshot, total_amount, status
        ) VALUES (
            'AGH-2026-VRFYD1', v_single_id, 'Equal Dates Guest', 'equal@example.com',
            CURRENT_DATE + 50, CURRENT_DATE + 50, 1,
            v_single_price, v_single_price, 'confirmed'
        );
        RAISE EXCEPTION 'FAIL [d1]: equal check-in/check-out dates were NOT rejected!';
    EXCEPTION
        WHEN check_violation THEN
            RAISE NOTICE 'PASS [d1]: equal dates rejected with SQLSTATE %', SQLSTATE;
    END;

    -- Test (d2): Reversed dates (check_out < check_in) must fail CHECK (23514)
    BEGIN
        INSERT INTO bookings (
            reference_code, room_id, customer_name, customer_email,
            check_in_date, check_out_date, guests,
            price_per_night_snapshot, total_amount, status
        ) VALUES (
            'AGH-2026-VRFYD2', v_single_id, 'Reversed Dates Guest', 'reversed@example.com',
            CURRENT_DATE + 55, CURRENT_DATE + 52, 1,
            v_single_price, v_single_price, 'confirmed'
        );
        RAISE EXCEPTION 'FAIL [d2]: reversed dates were NOT rejected!';
    EXCEPTION
        WHEN check_violation THEN
            RAISE NOTICE 'PASS [d2]: reversed dates rejected with SQLSTATE %', SQLSTATE;
    END;

    -- Test (d3): Invalid booking status must fail CHECK (23514)
    BEGIN
        INSERT INTO bookings (
            reference_code, room_id, customer_name, customer_email,
            check_in_date, check_out_date, guests,
            price_per_night_snapshot, total_amount, status
        ) VALUES (
            'AGH-2026-VRFYD3', v_single_id, 'Bad Status Guest', 'bad-status@example.com',
            CURRENT_DATE + 60, CURRENT_DATE + 62, 1,
            v_single_price, ROUND(v_single_price * 2, 2), 'pending'
        );
        RAISE EXCEPTION 'FAIL [d3]: invalid booking status was NOT rejected!';
    EXCEPTION
        WHEN check_violation THEN
            RAISE NOTICE 'PASS [d3]: invalid booking status rejected with SQLSTATE %', SQLSTATE;
    END;

    -- Test (e): Case-insensitive unique email index + Phase 7 refresh_sessions / audit_logs FKs
    INSERT INTO users (full_name, email, password_hash, role)
    VALUES ('Verify User', 'Verify.Case@example.com', '$2b$12$placeholderhashvalueforverifytestonly000000000000', 'guest')
    RETURNING id INTO v_user_id;

    BEGIN
        INSERT INTO users (full_name, email, password_hash, role)
        VALUES ('Duplicate Case User', 'verify.case@EXAMPLE.com', '$2b$12$placeholderhashvalueforverifytestonly000000000000', 'guest');
        RAISE EXCEPTION 'FAIL [e]: case-insensitive duplicate email was NOT rejected!';
    EXCEPTION
        WHEN unique_violation THEN
            RAISE NOTICE 'PASS [e]: case-insensitive duplicate user email rejected with SQLSTATE %', SQLSTATE;
    END;

    INSERT INTO refresh_sessions (user_id, token_hash, expires_at)
    VALUES (v_user_id, 'verify_token_hash_unique_check_0001', NOW() + INTERVAL '1 day');

    BEGIN
        INSERT INTO refresh_sessions (user_id, token_hash, expires_at)
        VALUES (v_user_id, 'verify_token_hash_unique_check_0001', NOW() + INTERVAL '1 day');
        RAISE EXCEPTION 'FAIL [f1]: duplicate refresh_sessions token_hash was NOT rejected!';
    EXCEPTION
        WHEN unique_violation THEN
            RAISE NOTICE 'PASS [f1]: duplicate refresh_sessions.token_hash rejected with SQLSTATE %', SQLSTATE;
    END;

    INSERT INTO audit_logs (actor_user_id, actor_role, action, entity_type, entity_id)
    VALUES (v_user_id, 'guest', 'verify.test', 'user', v_user_id::TEXT)
    RETURNING id INTO v_audit_id;

    DELETE FROM users WHERE id = v_user_id;

    SELECT COUNT(*) INTO v_session_count FROM refresh_sessions WHERE user_id = v_user_id;
    SELECT actor_user_id INTO v_audit_actor FROM audit_logs WHERE id = v_audit_id;

    IF v_session_count <> 0 THEN
        RAISE EXCEPTION 'FAIL [f2]: refresh_sessions did not cascade delete with user';
    END IF;
    IF v_audit_actor IS NOT NULL THEN
        RAISE EXCEPTION 'FAIL [f3]: audit_logs.actor_user_id was not set NULL on user delete';
    END IF;
    RAISE NOTICE 'PASS [f2/f3]: refresh_sessions CASCADE and audit_logs SET NULL verified';
END $$;

ROLLBACK;

\echo '=== 8. Post-Rollback Row Counts (Must Match Step 2) ==='
SELECT 'rooms' AS table_name, COUNT(*) AS row_count FROM rooms
UNION ALL
SELECT 'users', COUNT(*) FROM users
UNION ALL
SELECT 'bookings', COUNT(*) FROM bookings
UNION ALL
SELECT 'bookings (confirmed)', COUNT(*) FROM bookings WHERE status = 'confirmed'
UNION ALL
SELECT 'bookings (checked_in)', COUNT(*) FROM bookings WHERE status = 'checked_in'
UNION ALL
SELECT 'bookings (checked_out)', COUNT(*) FROM bookings WHERE status = 'checked_out'
UNION ALL
SELECT 'bookings (cancelled)', COUNT(*) FROM bookings WHERE status = 'cancelled'
UNION ALL
SELECT 'refresh_sessions', COUNT(*) FROM refresh_sessions
UNION ALL
SELECT 'audit_logs', COUNT(*) FROM audit_logs
UNION ALL
SELECT 'schema_migrations', COUNT(*) FROM schema_migrations;