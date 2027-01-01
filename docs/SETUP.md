# Local Setup Guide

Everything runs locally with zero external paid services or cloud dependencies.

## Prerequisites

- **Node.js** `20+` and **npm** `10+`
- **PostgreSQL** `16+` running locally on `localhost:5432`

On macOS with Homebrew PostgreSQL 16 (keg-only):

```bash
export PATH="/opt/homebrew/opt/postgresql@16/bin:$PATH"
```

## 1. Clone and Install Dependencies

```bash
git clone https://github.com/Arpita-245/hotelbooking.git
cd hotelbooking
npm run install:all
```

## 2. Create Local Databases

Create both the development database and a separate isolated test database (the test suite refuses to truncate any database whose name does not contain `test` or that matches `DATABASE_URL`):

```bash
createdb hotel_booking
createdb hotel_booking_test
psql -d hotel_booking_test -v ON_ERROR_STOP=1 -f database/schema.sql
```

The PostgreSQL role must be permitted to install the `btree_gist` extension (default for local PostgreSQL superuser/owner roles).

## 3. Configure Environment Variables

Copy the example files (never commit real `.env` files):

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

### `backend/.env`

| Variable | Default / Example | Required | Notes |
|---|---|---|---|
| `PORT` | `4000` | No | Express API listen port. |
| `NODE_ENV` | `development` | No | `development`, `test`, or `production`. |
| `DATABASE_URL` | `postgresql://localhost:5432/hotel_booking` | Yes | Primary PostgreSQL connection URL. |
| `TEST_DATABASE_URL` | `postgresql://localhost:5432/hotel_booking_test` | Test mode | Must differ from `DATABASE_URL`. |
| `FRONTEND_ORIGIN` | `http://localhost:5173` | No | Comma-separated CORS origin allowlist (no `*`). |
| `TRUST_PROXY` | `false` | No | `false` or hop count `1..10` behind a proxy. |
| `PG_POOL_MAX` | `20` | No | Maximum PostgreSQL pool connections (`1..100`). |
| `JWT_SECRET` | Generate with `openssl rand -hex 32` | Yes | Minimum `32` chars; placeholder value is rejected. |
| `ADMIN_EMAIL` | `admin@aureliagrand.com` | For `db:setup` | Initial administrator email. |
| `ADMIN_PASSWORD` | Strong password (8 to 72 UTF-8 bytes) | For `db:setup` | Placeholder value is rejected. |
| `ADMIN_FULL_NAME` | `Aurelia Concierge Admin` | No | Display name for seeded admin. |

### `frontend/.env`

| Variable | Default / Example | Notes |
|---|---|---|
| `VITE_API_BASE_URL` | `/api` | Proxied to `http://localhost:4000` in dev/preview. |

## 4. Run Migrations, Seed Data, and Seed Admin

```bash
npm run db:setup
```

`npm run db:setup` safely executes:
1. Versioned additive migrations (`database/migrations/001_initial_schema.sql`, `002_phase7_engineering.sql`) under a PostgreSQL advisory lock.
2. Idempotent room and sample booking seed (`database/seed.sql`, preserving existing rows).
3. Admin account upsert from `backend/.env` using `bcryptjs` cost `12`.

Individual database commands:

```bash
npm run db:migrate   # Apply pending SQL migrations only
npm run db:seed      # Re-run idempotent seed.sql only
```

## 5. Start the Application

```bash
npm run dev
```

This single command starts both processes via `scripts/dev.mjs` (detached process groups ensure clean shutdown on `Ctrl+C` / `SIGTERM`):

- **Frontend:** `http://localhost:5173`
- **Backend API:** `http://localhost:4000/api`
- **Swagger UI:** `http://localhost:4000/api/docs`
- **Guest Sign In:** `http://localhost:5173/login`
- **Staff Portal:** `http://localhost:5173/staff/login` (use `ADMIN_EMAIL` / `ADMIN_PASSWORD` from `backend/.env`)

## 6. Build and Preview Production Locally

```bash
npm run typecheck
npm run build
npm run preview   # Serves frontend/dist locally on :5173
```

## Troubleshooting

- **`EADDRINUSE :::4000` or `:5173`:** Check `lsof -nP -iTCP:4000 -sTCP:LISTEN` to stop any lingering process from a prior session.
- **Invalid backend environment configuration:** Verify `JWT_SECRET` is at least 32 characters and neither `JWT_SECRET` nor `ADMIN_PASSWORD` still uses the example placeholder text.
- **Database connection refused (`503`):** Ensure PostgreSQL 16 is running (`brew services start postgresql@16` on macOS).
