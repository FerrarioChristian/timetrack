# TimeTrack

Personal multi-user productivity, time tracking, cyclic routines, and unified daily planner built with **SvelteKit (Svelte 5 Runes)**, **Bun**, **PostgreSQL + Drizzle ORM**, **Tailwind CSS v4**, **shadcn-svelte**, **LayerChart**, and **Paraglide JS** i18n.

## Features

- **Dashboard & Analytics**: Daily & weekly time KPIs, live active-session cards, weekly category breakdown (`LayerChart`), today's routine summary, and quick-start activity triggers.
- **Activities & Time Tracking**: Color-coded categories, searchable/filterable activity grid with archiving, concurrent multi-activity live timers, **global persistent active-timer pill** in the header, configurable **Pomodoro** overlay, 14-day trend charts, and manual session CRUD with midnight-splitting accuracy.
- **Goals**: Weekly and monthly **Minimum Targets** (`TARGET`) and **Maximum Limits** (`LIMIT`) scoped globally, to a category, or to a specific activity, supporting hours + minutes.
- **Cyclic Routines & Session Runner**:
  - Floating interval (`Every N days`) or fixed weekday (`Every Mon, Thu`) schedules.
  - Structured composable checklist steps per routine and optional TimeTrack activity auto-logging (with atomic Undo).
  - **Single Routine Timer** (Stopwatch / Countdown).
  - **Dual-Mode Guided Session Runner**: **Calibration Mode (Manual)** with count-up stopwatch, human-readable delta (`+3m 05s`), skip support, and 1-click **"Set estimate"** calibration; or **Flow Mode (Auto-Advance)** with countdown and `+1 min` extend.
  - **GitHub-style Consistency Heatmap** (26 weeks + current week) filterable per routine with live streak recalculation.
- **Unified Calendar & Planner**: Month and Week views with true week-by-week navigation, period KPIs, and a 3-section **Day Agenda Sheet** integrating work targets vs tracked sessions, scheduled/projected/completed routines, and checkable personal plans (`DailyPlanItem`).
- **Auth & Demo Workspace**: Stateful PostgreSQL session cookies (`HttpOnly`, `SameSite=Lax`, 30-day sliding expiry), salted `scrypt` password hashing, strict per-user ownership isolation, and one-click **Demo Access** (`demo` / `demo1234`).

---

## Local Development (Bun)

### 1. Configure Environment

```bash
cp .env.example .env
# Edit DATABASE_URL if using a local PostgreSQL instance instead of Docker
```

### 2. Start PostgreSQL & Run Migrations

```bash
bun install
bun run db:start      # Starts postgres:17-alpine via Docker Compose
bun run db:migrate    # Applies Drizzle SQL migrations
bun run db:seed       # Optional: seeds demo / demo1234 workspace
```

### 3. Start Dev Server

```bash
bun run dev
```

---

## Self-Hosting with Docker Compose

Run the full production stack (PostgreSQL 17 + Bun-powered SvelteKit server with automatic Drizzle migrations on boot):

```bash
cp .env.example .env
# Set a strong POSTGRES_PASSWORD and your public ORIGIN in .env
docker compose up -d --build
```

The application will be available at `http://localhost:3000` (or the `PORT` configured in `.env`).

---

## Internationalization (Paraglide JS)

UI copy is compiled type-safely from `messages/en.json`. To add a new locale (e.g. Italian `it`):

1. Add `"it"` to `locales` in `project.inlang/settings.json`.
2. Create `messages/it.json` mirroring keys from `messages/en.json`.
3. Run `bun run i18n:compile`.

---

## Scripts

| Command               | Description                                                |
| --------------------- | ---------------------------------------------------------- |
| `bun run dev`         | Start Vite dev server                                      |
| `bun run build`       | Build production server bundle (`build/`)                  |
| `bun run check`       | Compile i18n, sync SvelteKit types, and run `svelte-check` |
| `bun test`            | Run unit tests (`tests/domain/*.test.ts`)                  |
| `bun run db:generate` | Generate Drizzle SQL migration from `schema.ts`            |
| `bun run db:migrate`  | Apply pending SQL migrations                               |
| `bun run db:seed`     | Seed idempotent demo workspace (`demo` / `demo1234`)       |
| `bun run db:studio`   | Open Drizzle Studio                                        |
