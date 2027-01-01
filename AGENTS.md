# AGENTS.md — Multi-Agent Orchestration Contract

**Project:** Aurelia Grand Hotel — Hotel Booking Management System  
**Status:** Complete (all implementation, verification, and documentation shipped on `main`; see [README.md](README.md) and `docs/` for the current user- and developer-facing reference)  
**Core Rule:** Read `AGENTS.md`, `ARCHITECTURE.md`, and `TASKS.md` before any action. Stay strictly inside your owned paths. Do not edit shared contracts without Coordinator approval.

---

## 1. Roster & Strict File Ownership

| Agent | Registered Name | Owned Paths (Write Access) | Forbidden Paths | Model / Mode |
|---|---|---|---|---|
| **Coordinator** | parent session | `AGENTS.md`, `ARCHITECTURE.md`, `TASKS.md`, `.gitignore`, root `docker-compose.yml` (if added later) | Do not duplicate specialist work | Parent |
| **Agent 01 — Database Engineer** | `db-engineer` | `database/` | `backend/`, `frontend/`, `docs/`, `README.md`, planning docs | `invoke_subagent` (`inherit`) |
| **Agent 02 — Backend Engineer** | `backend-engineer` | `backend/` *(except `backend/tests/`)* | `database/`, `frontend/`, `docs/`, `README.md`, planning docs | `invoke_subagent` (`inherit`) |
| **Agent 03 — Frontend & UI/UX Engineer** | `frontend-engineer` | `frontend/` *(except `frontend/public/images/`)* | `database/`, `backend/`, `frontend/public/images/`, `docs/`, `README.md`, planning docs | `invoke_subagent` (`inherit`) |
| **Agent 04 — Integration & QA Engineer** | `qa-engineer` | `backend/tests/`, `docs/screenshots/`, `README.md` | `database/`, `backend/src/`, `frontend/`, planning docs | `invoke_subagent` (`inherit`) |
| **Agent 05 — Code Reviewer** | `code-reviewer` | **None (read-only)** | All files | `invoke_subagent` (`inherit`) |
| **Media Generation (built-in)** | `image-generator` | `frontend/public/images/` *(exclusively reserved)* | All code/docs | Built-in subagent |
| **Browser Helper (built-in)** | `browser` | None (live Chrome DevTools verification & screenshot capture) | All files | Built-in subagent |

> **Workspace note:** This file was originally drafted before the initial commit. The repository now has full Git history on `main`, and `Workspace: "inherit"` with the strictly disjoint ownership table above remains the convention for conflict-free edits.

---

## 2. Finalized Stack (Do Not Change)

- **Database:** PostgreSQL `16.16` (already running on `localhost:5432`) + `btree_gist` (`1.7`)
- **Backend:** Node.js `v20.20.0`, TypeScript (strict), Express, `pg` (100% parameterized SQL), Zod, `helmet`, `cors`, `express-rate-limit`, `dotenv`
- **Frontend:** React, Vite, TypeScript (strict), Tailwind CSS, React Router v6, `lucide-react`
- **Auth/Security (Core — Refined):** `jsonwebtoken` + `bcryptjs` (cost 12) + `cookie-parser` (`HttpOnly` cookie + Bearer fallback + scoped `X-Booking-Token` for guest booking receipts/cancellations)
- **Testing:** Vitest + Supertest against PostgreSQL `hotel_booking_test`

Local PostgreSQL binary path (Homebrew keg-only): `/opt/homebrew/opt/postgresql@16/bin/psql`.

---

## 3. Non-Negotiable Engineering Rules

1. **Contract-first:** `ARCHITECTURE.md` is the single source of truth for table names, column names, API routes, camelCase JSON payloads, error codes, and `/images/*.png` paths. If you find a flaw, message the Coordinator — do not silently drift.
2. **Parameterized SQL only:** Never concatenate user input into SQL strings.
3. **Server-side pricing:** Ignore any client-supplied `nights` or `totalAmount`. Always read `rooms.price_per_night` inside a PostgreSQL transaction and calculate `total_amount = nights * price_per_night`.
4. **Database-level double-booking guard:** Rely on PostgreSQL `EXCLUDE USING gist` (`SQLSTATE 23P01`) mapped to `409 BOOKING_CONFLICT` (do not rely solely on check-then-insert).
5. **No hardcoded secrets:** Read secrets/URLs from `.env` (commit `.env.example` only). Never commit `.env` or `node_modules/`.
6. **Strict PII & Access Control (Finalized):** Public endpoints (`GET /api/rooms`, `GET /api/rooms/:id`) NEVER expose customer names, emails, or booking IDs. `GET /api/bookings` (all bookings management view) requires authenticated `admin` (`401` unauth, `403` non-admin). `GET /api/bookings/:idOrRef`, `PATCH /api/bookings/:idOrRef`, and `PATCH /api/bookings/:idOrRef/cancel` require either `admin`, the owning authenticated user (`user_id` strictly, never unverified email matching), or a valid matching `X-Booking-Token` JWT issued by `POST /api/bookings` or `POST /api/bookings/lookup` (`referenceCode` + `customerEmail`).
7. **Media reservation:** `frontend/public/images/` is exclusively owned by Media Generation (`image-generator`). Agent 03 references `/images/*.png` paths from `ARCHITECTURE.md` without writing files into `frontend/public/images/`.
8. **Scope discipline:** Finish core mandatory + security + P1 features cleanly before optional polish. Avoid unnecessary packages or abstractions; keep code clean and easy for an intern to explain.
9. **Verification before reporting done:** Every write agent must run its own checks (`psql` verification for Agent 01, `tsc --noEmit && npm run build` for Agents 02 & 03, `vitest` + E2E report for Agent 04) and return exact pass/fail output.
10. **Strict one-file-per-commit Git strategy (Coordinator-only):**
    - Every changed or added file gets its **own** separate commit and push (`N` files = `N` commits and `N` individual pushes).
    - Never use `git add .` or `git add -A`. Never combine multiple files into one commit. Never squash commits.
    - Stage, commit, and push each file individually with a meaningful, file-specific Conventional Commit message (`feat:`, `fix:`, `refactor:`, `test:`, `docs:`, `chore:`).
    - Exclude secrets, `.env` files, build artifacts (`dist/`), and generated dependencies (`node_modules/`).
    - **Only the Coordinator (Orchestrator)** may run `git add`, `git commit`, and `git push` to prevent conflicts between parallel subagents.
    - Do not deploy externally without explicit user approval.

---

## 4. Handoff & Escalation Protocol

- **Completion message format (keep under 20 lines):**
  1. Files created/modified
  2. Commands run + pass/fail result
  3. Contract deviations or blockers (explicitly write `None` if clean)
  4. Ready-for-next-phase status
- **Bug reporting (Agents 04 & 05):** Never patch files outside your ownership. Report exact file path, line number, reproduction command/input, expected vs actual behavior, and severity (`CRITICAL` / `HIGH` / `MEDIUM` / `LOW`).
- **Time-box rule:** If a subtask blocks for > 5 minutes, report immediately to the Coordinator instead of looping.
