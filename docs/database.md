# Database, Migrations & Docker Guide

## 1. Stack & Connection

- **Database**: PostgreSQL 17 (`postgres:17-alpine` in `compose.yaml`)
- **ORM**: Drizzle ORM (`drizzle-orm`, `drizzle-kit`, `postgres` driver)
- **Schema file**: `src/lib/server/db/schema.ts`
- **Client file**: `src/lib/server/db/index.ts`
- **Migrations folder**: `drizzle/` (versioned SQL files committed to Git)

### Lazy DB Initialization (Important Pitfall)

`src/lib/server/db/index.ts` exports `db` via a lazy `Proxy` and `getPgClient()` helper so `DATABASE_URL` is only read on the first actual query.

- **Why**: SvelteKit's `vite build` imports server modules during route analysis, and Docker's `builder` stage runs without a live database or `DATABASE_URL`. Never revert `index.ts` to throw eagerly at top-level module evaluation.

---

## 2. Schema Overview (`src/lib/server/db/schema.ts`)

All primary keys are PostgreSQL `uuid` (`defaultRandom()`), except `auth_sessions.id` (SHA-256 hex text). All enums use `pgEnum` (never integer ordinals).

| Table                       | Purpose                                                                                                                | Key Constraints & Indexes                                                                                            |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `users`                     | User accounts, IANA `timezone`, `wake_time`, `bed_time`, sleep target                                                  | `UNIQUE(username)`, `CHECK(sleep_target_minutes BETWEEN 180 AND 960)`                                                |
| `auth_sessions`             | Stateful session tokens (SHA-256)                                                                                      | `FK(user_id) CASCADE`, `INDEX(user_id)`                                                                              |
| `categories`                | Color-coded life areas (`color` token)                                                                                 | `UNIQUE(user_id, name)`                                                                                              |
| `tags`                      | Flexible context/location tags (`#train`, `#outside`, `#studio`, ...)                                                  | `UNIQUE(user_id, name)`, `INDEX(user_id)`                                                                            |
| `activity_tags`             | Many-to-many tags assigned to activities                                                                               | `PK(activity_id, tag_id)`, `FK(activity_id) CASCADE`, `FK(tag_id) CASCADE`                                           |
| `routine_tags`              | Many-to-many tags assigned to routines                                                                                 | `PK(routine_id, tag_id)`, `FK(routine_id) CASCADE`, `FK(tag_id) CASCADE`                                             |
| `activities`                | Trackable projects/activities (`focus_level`, `default_estimated_minutes`, `archived_at`)                              | `FK(category_id) SET NULL`, `INDEX(user_id, archived_at)`                                                            |
| `activity_todos`            | Per-activity backlog & planned work tasks (`planned_date`, `time_slot`, `focus_level_override`)                        | `FK(activity_id) CASCADE`, `INDEX(user_id, planned_date)`, `INDEX(activity_id, status, sort_order)`                  |
| `activity_sessions`         | Live (`end_at IS NULL`) and completed blocks, optional `todo_id`                                                       | **Partial unique index** `UNIQUE(activity_id) WHERE end_at IS NULL`, `FK(todo_id) SET NULL`, `INDEX(todo_id)`        |
| `goals`                     | `WEEKLY`/`MONTHLY` `TARGET`/`LIMIT` goals                                                                              | `CHECK(target_minutes > 0)`, `CHECK(NOT (category_id IS NOT NULL AND activity_id IS NOT NULL))`                      |
| `routine_groups`            | Optional editable/renamable routine playlists linked to Categories                                                     | `UNIQUE(user_id, name)`, `FK(category_id) SET NULL`, `default_time_slot`, `INDEX(user_id, sort_order)`               |
| `routines`                  | Cyclic habits with optional direct `category_id`, `focus_level`, `time_slot`, `preferred_time`, and schedule overrides | `FK(category_id) SET NULL`, `FK(activity_id) SET NULL`, `target_days_of_week smallint[]`, `last_completed_date date` |
| `routine_group_memberships` | Many-to-many join allowing a routine to belong to 0 (standalone), 1, or multiple session groups                        | `PK(routine_id, group_id)`, `FK(routine_id) CASCADE`, `FK(group_id) CASCADE`, `INDEX(group_id, sort_order)`          |
| `routine_checklist_items`   | Ordered sub-steps per routine                                                                                          | `FK(routine_id) CASCADE`, `INDEX(routine_id, sort_order)`                                                            |
| `routine_completions`       | Completion history & actual duration                                                                                   | `completed_date date`, `FK(linked_activity_session_id) SET NULL` (enables atomic Undo)                               |
| `daily_plan_items`          | Calendar `WORK_TARGET`, `EVENT`, `PERSONAL` items                                                                      | `date date`, optional `start_time`, `sort_order`, `FK(activity_id) SET NULL`                                         |
| `sleep_logs`                | Nightly sleep duration, `bed_at`/`wake_at`, optional `quality` (1–5)                                                   | `UNIQUE(user_id, date)`, `CHECK(duration_minutes BETWEEN 1 AND 1440)`                                                |

### Key Design Decisions

- **Concurrent tracking**: The partial unique index on `activity_sessions` prevents two simultaneous running sessions on the _same_ activity, while allowing multiple _different_ activities to be tracked concurrently.
- **Safe deletion**: Deleting a `category` sets `activities.category_id = NULL` instead of wiping activity history. Deleting an `activity` sets `routines.activity_id = NULL` and `daily_plan_items.activity_id = NULL` to avoid FK crashes.
- **`completed_date` (`date`) alongside `completed_at` (`timestamptz`)**: Stores the user's local calendar date (`YYYY-MM-DD`) at completion time, eliminating UTC midnight drift on heatmaps and streaks.

---

## 3. Migration Workflow

Whenever you modify `src/lib/server/db/schema.ts`:

```bash
# 1. Generate a versioned SQL migration in drizzle/
bun run db:generate

# 2. Inspect the generated SQL in drizzle/000X_*.sql before applying

# 3. Apply migrations to the database pointed to by DATABASE_URL
bun run db:migrate

# Optional: inspect data visually
bun run db:studio
```

- **Production migrations**: `src/lib/server/db/migrate.ts` runs programmatically using `drizzle-orm/postgres-js/migrator`, so the Docker `runner` image does **not** need `drizzle-kit` in production dependencies.
- **Runtime dependencies**: Keep `drizzle-orm`, `postgres`, and `zod` in `package.json` `"dependencies"` (not `devDependencies`) so `bun install --production` inside `Dockerfile` includes them.

---

## 4. Demo Seeder (`demo` / `demo1234`)

- Implementation: `src/lib/server/services/demo-seeder.service.ts` + CLI runner `src/lib/server/db/seed.ts`.
- Triggered either via `bun run db:seed` or automatically when clicking **"Sign in as Demo"** on `/login`.
- **Strict isolation**: Every existence check is scoped to `eq(table.userId, demoUser.id)` — never global `count()`. Safe to run alongside real user accounts.
- `ensureFreshDemoSessions` keeps the demo user's current week populated whenever `demo` visits `/`.

---

## 5. Docker & Home-Server Self-Hosting

- `compose.yaml` defines two services:
  - `db`: `postgres:17-alpine` with `pg_isready` healthcheck and persistent `pgdata` volume.
  - `app`: Multi-stage `Dockerfile` (`oven/bun:1-alpine`), waits for healthy `db`, automatically executes `bun run src/lib/server/db/migrate.ts` on startup, then launches `bun build/index.js`.
- **Deploy command**:
  ```bash
  cp .env.example .env
  # Edit POSTGRES_PASSWORD and ORIGIN (e.g. https://timetrack.yourdomain.com)
  docker compose up -d --build
  ```
- **Local dev with Docker DB only**: `bun run db:start` starts just the `db` container.
