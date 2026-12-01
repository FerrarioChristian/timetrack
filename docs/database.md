# Domain Glossary, Database & Docker Guide

> **Single source of truth for columns & constraints**: read `src/lib/server/db/schema.ts` directly. This guide documents the **conceptual entity model**, **design rationale**, and **persistence/deployment rules** so we never duplicate raw schema inventories.

---

## 1. Domain Glossary & Entity Model

TimeTrack is built around **4 core concepts** so **Today**, **Tomorrow**, and **Calendar** share one clean mental model:

1. **Activity** (`activities`) — Continuous project or life area (e.g. _TimeTrack_, _Portfolio_, _Groceries_). Activities have no date of their own; you track live sessions against them and group them under **Categories** (with an icon + stats color) and **Context Tags** (`#train`, `#outside`, `#studio`).
2. **Activity Todo** (`activity_todos`) — A concrete, completable task inside an Activity (e.g. _"Implement wrap-up checkbox"_). Supports duration estimates, optional `plannedDate` / `preferredTime` / `timeSlot`, `focusLevelOverride`, and `OPEN` / `IN_PROGRESS` / `DONE` status.
3. **Routine & Routine Groups** (`routines`, `routine_groups`) — Cyclic habits (`DAYS_INTERVAL` or `WEEKLY_DAYS`) that auto-project onto days, optionally belonging to 0 (standalone), 1, or multiple Routine Groups (playlists with optional `defaultTimeSlot` and `preferredTime`).
4. **Daily Plan Items** (`daily_plan_items`) — Lightweight day-specific items in two unified forms:
   - **Activity Block** (`WORK_TARGET`): _"Dedicate X minutes to this Activity on this day"_ without creating a formal Todo. **Has no separate title** (displays the Activity's name directly; if you need a specific task title, create an **Activity Todo** instead).
   - **Event** (`EVENT`): External commitment or appointment not tied to an Activity (e.g. _Dentist 15:00_), with optional start time and optional duration. _(Legacy `PERSONAL` rows are treated identically to `Event` in the UI; do not re-introduce a separate "Personal Task" or "Work Target / Work Block" label.)_

---

## 2. Database Stack & Key Design Decisions

- **Stack**: PostgreSQL 17 + Drizzle ORM (`src/lib/server/db/schema.ts`, migrations in `drizzle/`).
- **Lazy DB proxy (`src/lib/server/db/index.ts`)**: `DATABASE_URL` is read lazily on the first query, never at top-level module evaluation, so `vite build` and Docker's `builder` stage succeed without a live database.
- **Concurrent tracking**: A partial unique index on `activity_sessions` (`WHERE end_at IS NULL`) prevents two simultaneous running sessions on the _same_ activity while allowing multiple _different_ activities to be tracked concurrently.
- **Safe deletion**: Deleting a `category` or `activity` uses `ON DELETE SET NULL` on historical references (`activities.category_id`, `routines.activity_id`, `daily_plan_items.activity_id`) rather than wiping history.
- **Local calendar date (`completed_date`)**: Stored as `'YYYY-MM-DD'` alongside `timestamptz` (`completed_at`) so heatmaps and streaks never suffer UTC midnight drift.

---

## 3. Migration & Demo Seeder Rules

- **Schema changes**: Edit `src/lib/server/db/schema.ts` -> run `bun run db:generate` -> inspect the generated SQL (always non-destructive!) -> run `bun run db:migrate`. Never wipe or alter personal user accounts.
- **Production migrations**: `src/lib/server/db/migrate.ts` runs programmatically at container startup (`bun run src/lib/server/db/migrate.ts && exec bun build/index.js`), so `drizzle-orm`, `postgres`, and `zod` must stay in `"dependencies"` in `package.json`.
- **Demo Seeder (`demo` / `demo1234`)**: `src/lib/server/services/demo-seeder.service.ts` scopes every existence check to `eq(table.userId, demoUser.id)`. It is safe to run alongside real user accounts.

---

## 4. Docker & Self-Hosting

- **Local dev DB**: `compose.yaml` (`bun run db:start` starts Postgres on port `5433`).
- **Production (`compose.prod.yaml` on homelab)**: Binds the app strictly to `127.0.0.1:<port>:3000` behind Nginx HTTPS, keeps Postgres internal to the Compose bridge network (avoiding host port collisions), sets `ORIGIN=https://...` for SvelteKit CSRF protection, and sets `SEED_DEMO_ON_START=false` when restoring an existing database.
