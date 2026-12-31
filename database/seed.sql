-- Aurelia Grand Hotel — Idempotent Seed Data
-- Matches ARCHITECTURE.md Section 5 (8 rooms, local /images/*.png assets).
-- Safe to run repeatedly: no duplicate rooms, bookings, or sequence drift.
-- No user/admin credentials are seeded here (backend setup.ts seeds admin from env).

BEGIN;

-- ---------------------------------------------------------------------------
-- Rooms (8 rooms across Single, Double, Deluxe, Suite, Family)
-- ---------------------------------------------------------------------------

INSERT INTO rooms (
    name,
    room_type,
    price_per_night,
    description,
    image_url,
    max_guests,
    amenities,
    is_available
)
SELECT
    v.name,
    v.room_type,
    v.price_per_night,
    v.description,
    v.image_url,
    v.max_guests,
    v.amenities,
    TRUE
FROM (
    VALUES
        (
            'Quiet Atelier Single',
            'Single',
            119.00::NUMERIC(10, 2),
            'An intimate sanctuary designed for solo travelers, featuring custom walnut millwork, Belgian linen bedding, acoustic drapery, and a dedicated writing desk bathed in soft north light.',
            '/images/room-single-quiet.png',
            1::SMALLINT,
            ARRAY[
                'High-Speed Wi-Fi',
                'Writing Desk',
                'Rain Shower',
                'Espresso Bar',
                'Smart TV',
                'Blackout Drapery',
                'In-Room Safe'
            ]
        ),
        (
            'Courtyard Study Single',
            'Single',
            139.00::NUMERIC(10, 2),
            'Overlooking the limestone inner courtyard, this serene single retreat pairs warm brass lighting and a reading armchair with curated bath botanicals and whisper-quiet climate control.',
            '/images/room-single-courtyard.png',
            1::SMALLINT,
            ARRAY[
                'Courtyard View',
                'High-Speed Wi-Fi',
                'Reading Alcove',
                'Rain Shower',
                'Espresso Bar',
                'Luxury Bath Amenities',
                'Climate Control',
                'In-Room Safe'
            ]
        ),
        (
            'Classic Heritage Double',
            'Double',
            179.00::NUMERIC(10, 2),
            'Refined architectural proportions meet timeless comfort in our Classic Heritage Double, complete with a plush queen bed, honed travertine bath, and bespoke oak shelving.',
            '/images/room-double-classic.png',
            2::SMALLINT,
            ARRAY[
                'Queen Bed',
                'High-Speed Wi-Fi',
                'Marble Rain Shower',
                'Artisanal Minibar',
                'Espresso Bar',
                'Smart TV',
                'Plush Robes',
                'In-Room Safe'
            ]
        ),
        (
            'Botanical Garden Double',
            'Double',
            199.00::NUMERIC(10, 2),
            'Framed by tall sash windows opening onto the landscaped olive terrace, this sunlit double room offers a serene king bed, textured plaster walls, and complimentary evening tea service.',
            '/images/room-double-garden.png',
            2::SMALLINT,
            ARRAY[
                'King Bed',
                'Garden View',
                'High-Speed Wi-Fi',
                'Deep Soaking Shower',
                'Evening Tea Service',
                'Artisanal Minibar',
                'Bluetooth Speaker',
                'Plush Robes'
            ]
        ),
        (
            'Brass Terrace Deluxe',
            'Deluxe',
            259.00::NUMERIC(10, 2),
            'A spacious corner sanctuary extending onto a private furnished terrace with aged-brass accents, a king bed plus tailored daybed, and a spa-inspired limestone bathroom.',
            '/images/room-deluxe-terrace.png',
            3::SMALLINT,
            ARRAY[
                'King Bed',
                'Private Terrace',
                'Daybed Lounge',
                'High-Speed Wi-Fi',
                'Soaking Tub & Shower',
                'Espresso Bar',
                'Artisanal Minibar',
                'Evening Turndown'
            ]
        ),
        (
            'Skyline Corner Deluxe',
            'Deluxe',
            289.00::NUMERIC(10, 2),
            'Wrapped in dual-aspect floor-to-ceiling glazing for sweeping golden-hour skyline views, featuring a king bed, sculptural seating area, freestanding tub, and curated local library.',
            '/images/room-deluxe-panoramic.png',
            3::SMALLINT,
            ARRAY[
                'Panoramic City View',
                'King Bed',
                'Freestanding Tub',
                'Seating Area',
                'High-Speed Wi-Fi',
                'Espresso Bar',
                'Smart TV',
                'Evening Turndown'
            ]
        ),
        (
            'The Aurelia Signature Suite',
            'Suite',
            429.00::NUMERIC(10, 2),
            'Our flagship residential suite pairs a separate sunlit parlor and dining salon with a serene master bedroom, wraparound balcony, deep marble soaking tub, and priority concierge service.',
            '/images/room-suite-aurelia.png',
            4::SMALLINT,
            ARRAY[
                'Separate Living Salon',
                'Private Balcony',
                'King Bed & Sofa Bed',
                'Dining Table for Four',
                'Marble Soaking Tub',
                'Priority Concierge',
                'Artisanal Bar Cabinet',
                'Complimentary Breakfast'
            ]
        ),
        (
            'Grand Family Residence',
            'Family',
            349.00::NUMERIC(10, 2),
            'Thoughtfully crafted for multi-generational stays, uniting a serene master bedroom, connecting twin alcove, generous lounge seating, twin vanities, and family-friendly arrival amenities.',
            '/images/room-family-residence.png',
            6::SMALLINT,
            ARRAY[
                'Connecting Sleeping Areas',
                'King & Twin Beds',
                'Family Lounge',
                'Dual Vanity Bathroom',
                'High-Speed Wi-Fi',
                'Kitchenette Pantry',
                'Smart TV',
                'In-Room Safe'
            ]
        )
) AS v(name, room_type, price_per_night, description, image_url, max_guests, amenities)
WHERE NOT EXISTS (
    SELECT 1 FROM rooms r WHERE r.name = v.name
);

-- Sync serial sequence safely for rooms
SELECT setval(
    pg_get_serial_sequence('rooms', 'id'),
    COALESCE((SELECT MAX(id) FROM rooms), 1),
    (SELECT COUNT(*) > 0 FROM rooms)
);

-- ---------------------------------------------------------------------------
-- Sample Bookings (4 deterministic bookings; dates relative to CURRENT_DATE)
--   - SEED01..SEED03: confirmed on distinct rooms (non-overlapping)
--   - SEED04: cancelled on same room & overlapping dates as SEED01, proving
--             the partial exclusion constraint allows cancelled history.
-- ---------------------------------------------------------------------------

INSERT INTO bookings (
    reference_code,
    room_id,
    user_id,
    customer_name,
    customer_email,
    check_in_date,
    check_out_date,
    guests,
    price_per_night_snapshot,
    total_amount,
    status,
    special_requests,
    cancelled_at
)
SELECT
    b.reference_code,
    r.id,
    NULL,
    b.customer_name,
    b.customer_email,
    b.check_in_date,
    b.check_out_date,
    b.guests,
    r.price_per_night,
    ROUND(r.price_per_night * (b.check_out_date - b.check_in_date), 2),
    b.status,
    b.special_requests,
    CASE WHEN b.status = 'cancelled' THEN NOW() ELSE NULL END
FROM (
    VALUES
        (
            'AGH-2026-SEED01',
            'Classic Heritage Double',
            'Claire Beaumont',
            'claire.beaumont@example.com',
            (CURRENT_DATE + 7)::DATE,
            (CURRENT_DATE + 10)::DATE,
            2::SMALLINT,
            'confirmed',
            'High floor with morning light, please.'
        ),
        (
            'AGH-2026-SEED02',
            'Brass Terrace Deluxe',
            'Marcus Lindqvist',
            'marcus.lindqvist@example.com',
            (CURRENT_DATE + 12)::DATE,
            (CURRENT_DATE + 16)::DATE,
            2::SMALLINT,
            'confirmed',
            'Hypoallergenic pillows requested.'
        ),
        (
            'AGH-2026-SEED03',
            'The Aurelia Signature Suite',
            'Priya Nair',
            'priya.nair@example.com',
            (CURRENT_DATE + 20)::DATE,
            (CURRENT_DATE + 23)::DATE,
            3::SMALLINT,
            'confirmed',
            'Late evening arrival around 21:00; airport transfer inquiry.'
        ),
        (
            'AGH-2026-SEED04',
            'Classic Heritage Double',
            'Daniel Okafor',
            'daniel.okafor@example.com',
            (CURRENT_DATE + 8)::DATE,
            (CURRENT_DATE + 11)::DATE,
            2::SMALLINT,
            'cancelled',
            'Early check-in if available.'
        )
) AS b(
    reference_code,
    room_name,
    customer_name,
    customer_email,
    check_in_date,
    check_out_date,
    guests,
    status,
    special_requests
)
INNER JOIN rooms r ON r.name = b.room_name
ON CONFLICT (reference_code) DO NOTHING;

-- Sync serial sequence safely for bookings
SELECT setval(
    pg_get_serial_sequence('bookings', 'id'),
    COALESCE((SELECT MAX(id) FROM bookings), 1),
    (SELECT COUNT(*) > 0 FROM bookings)
);

COMMIT;
