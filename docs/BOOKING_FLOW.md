# Booking Lifecycle and Double-Booking Prevention

This document explains how reservations are validated, priced, protected against concurrent overlap, modified, checked in/out, and cancelled.

## Booking Status Transitions

```mermaid
stateDiagram-v2
    [*] --> confirmed : POST /api/bookings
    confirmed --> confirmed : PATCH /api/bookings/:idOrRef (modify stay)
    confirmed --> checked_in : PATCH /check-in (admin, UTC today in stay window)
    confirmed --> cancelled : PATCH /cancel (admin, owner, or token)
    checked_in --> checked_out : PATCH /check-out (admin)
    checked_out --> [*]
    cancelled --> [*]
```

- **Active blocking states:** `confirmed` and `checked_in` both occupy the room inside `bookings_no_overlap`.
- **Released states:** `cancelled` and `checked_out` immediately free the dates for rebooking without deleting historical records.
- **Edit restriction:** Only `confirmed` stays may be modified, and the resulting `checkInDate` (whether changed or unchanged) must be UTC today or later.
- **Check-in window:** Administrators may only check in a `confirmed` reservation when UTC today satisfies `checkInDate <= today < checkOutDate`, checked under a `FOR UPDATE` row lock.

## End-to-End Booking Sequence

```mermaid
sequenceDiagram
    actor Guest
    participant UI as BookingForm / Confirmation
    participant API as Express Bookings Service
    participant DB as PostgreSQL 16
    participant Hub as SSE Events Hub

    Guest->>UI: Select room, dates, guests, details
    Note over UI: If signed in, refreshAuthSessionStatus()\nprevents expired 15m tokens from\norphaning bookings as anonymous
    UI->>API: POST /api/bookings
    API->>API: Zod validation (UTC today, <= 30 nights, email)
    API->>DB: BEGIN
    API->>DB: SELECT room (is_available, price_per_night, max_guests)
    API->>API: Compute integer-cent total = priceCents * nights / 100
    API->>DB: INSERT bookings (savepoint retry on rare ref collision)
    alt Overlap detected by GiST index
        DB-->>API: SQLSTATE 23P01
        API->>DB: ROLLBACK
        API-->>UI: 409 BOOKING_CONFLICT
    else Committed cleanly
        API->>DB: INSERT audit_logs (booking.created)
        API->>DB: COMMIT
        API->>Hub: emitAvailabilityChanged & emitAdminBookingEvent
        API-->>UI: 201 Booking + scoped X-Booking-Token
        UI-->>Guest: Printable reservation folio (/confirmation/:ref)
    end
```

## Double-Booking Prevention Mechanism

Rather than relying on an application-level `SELECT` followed by `INSERT` (which suffers from TOCTOU race conditions under parallel traffic), overlap safety is enforced atomically by PostgreSQL:

```mermaid
flowchart TD
    ReqA["Concurrent Request A\nRoom 3, Jan 10 to Jan 13"] --> TxA["PostgreSQL Tx A\nINSERT bookings"]
    ReqB["Concurrent Request B\nRoom 3, Jan 12 to Jan 15"] --> TxB["PostgreSQL Tx B\nINSERT bookings"]
    TxA --> GiST{"EXCLUDE USING gist\nroom_id = room_id\ndaterange('[)') && daterange('[)')\nWHERE status IN ('confirmed', 'checked_in')"}
    TxB --> GiST
    GiST -->|"First winner commits"| Ok["201 Created\nAGH-YYYY-XXXXXX"]
    GiST -->|"Second raises SQLSTATE 23P01"| Conflict["409 BOOKING_CONFLICT\nTransaction rolled back"]
```

### Half-Open Range `[)` Semantics

`daterange(check_in_date, check_out_date, '[)')` includes the check-in day and excludes the check-out day:

- Stay 1: `Jan 10` to `Jan 12` occupies `[Jan 10, Jan 12)` (nights of Jan 10 and Jan 11).
- Stay 2: `Jan 12` to `Jan 15` occupies `[Jan 12, Jan 15)` (nights of Jan 12, 13, 14).
- Their intersection is empty, so **back-to-back same-day turnover succeeds**.

## Server-Side Pricing Rules

Any client-supplied `nights`, `pricePerNight`, or `totalAmount` fields are ignored:

1. **New booking:** Reads `rooms.price_per_night` inside the transaction, stores it in `bookings.price_per_night_snapshot`, and computes `(Math.round(price * 100) * nights) / 100`.
2. **Same-room modification:** Preserves `price_per_night_snapshot` so earlier guests keep their booked nightly rate even if room pricing later increases.
3. **Room change modification:** Re-reads the target room's current `price_per_night` and verifies `is_available = TRUE` and guest capacity.
4. **Stored generated column:** PostgreSQL computes `nights = check_out_date - check_in_date`.

## Guest vs Admin Access Rules

- **Public room endpoints** never expose guest names, emails, or booking IDs (`bookedRanges` contains only `{ checkInDate, checkOutDate }`).
- **Guest lookup** (`POST /api/bookings/lookup`) requires an exact `referenceCode` + case-insensitive `customerEmail` match and returns a scoped `X-Booking-Token` for receipt viewing, modification, and cancellation.
- **Authenticated guest stays** (`GET /api/bookings/mine`) match strictly on `user_id = me.id`.
- **Admin console** (`/admin`) exposes all bookings, room CRUD, customer directory, audit logs, check-in/out actions, and formula-safe CSV export.
