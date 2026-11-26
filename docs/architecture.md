# Architecture & Security Guide

## 1. Layered Architecture

TimeTrack follows a strict unidirectional dependency flow to keep business logic testable and UI files small:

```text
Routes (+page.svelte / +page.server.ts / +server.ts)
   │
   ├──► UI Components (src/lib/components/<feature>/*)
   │       └──► shadcn-svelte Primitives (src/lib/components/ui/*)
   │
   ├──► Zod Schemas (src/lib/schemas/*)
   │
   └──► Server Services (src/lib/server/services/*)  [transactional, userId-scoped]
           ├──► Pure Domain Logic (src/lib/server/domain/* & src/lib/domain/*)
           └──► Drizzle DB Client (src/lib/server/db/*)
```

### Module Path Aliases (SvelteKit 3)

This project runs on **SvelteKit 3**, which uses Node subpath imports defined in `package.json`:

- `#lib/*` maps to `./src/lib/*` (always use `.js` extension in TypeScript imports, e.g. `#lib/server/db/index.js`, `#lib/utils/duration.js`).
- Framework config (`adapter-node` and enforced Svelte 5 Runes mode) lives in `vite.config.ts` (there is no `svelte.config.js`).

### Server / Client Import Boundary

- Anything inside `src/lib/server/` is strictly server-only. Importing runtime values from `#lib/server/*` inside a `.svelte` file or client `.ts` module fails the production build (`server_only_import`).
- Use `import type { ... }` in Svelte components when you only need a TypeScript interface from a service.
- Pure logic needed by **both** server and client (such as `buildConsistencyHeatmap` in `src/lib/domain/heatmap.ts`, date helpers in `src/lib/utils/date.ts`, and duration formatters in `src/lib/utils/duration.ts`) MUST live outside `src/lib/server/`.

---

## 2. Route Structure (`src/routes/`)

- `src/routes/+layout.svelte`: Root wrapper mounting `<ModeWatcher />`, `<Toaster />` (`svelte-sonner`), `layout.css`, and Paraglide locale links.
- `src/routes/+error.svelte`: Clean Notion-style error boundary displaying HTTP status code and navigation actions.
- `src/routes/(auth)/`: Public authentication routes without sidebar (`/login`, `/register`).
- `src/routes/(app)/`: Authenticated application shell (`+layout.server.ts` + `+layout.svelte` with `AppSidebar`, `TopHeader`, `ActiveTimerPill`, `PomodoroOverlay`, `StartSessionDialog`, `FocusConflictDialog`, `SessionWrapUpDialog`):
  - `/` — **Today Command Center** (conditional unlogged-sleep `Alert`, flat daily sleep/waking budget strip, focus-level filter, time-anchored schedule, planned todos, due routine groups with pull-forward/postpone, collapsible Completed & Postponed section with undoable todos/routines, active timers)
  - `/calendar` — Unified Month & Week calendar + `DayAgendaSheet` (work targets, planned todos, tracked sessions, routines, events, sleep badge)
  - `/stats` — Dedicated **Statistics** dashboard (wall-clock vs. attributed multitasked time, category breakdown, focus distribution, top activities & tracked todos, 14-day sleep trend & log editor, consistency heatmap)
  - `/activities`, `/activities/[id]`, and `/activities/[id]/todos/[todoId]` — Collapsible Category-grouped Activities list, Project Detail with Todos backlog & session history, and dedicated Todo Detail subpage (notes, estimate, planned date/time slot, focus override, linked sessions)
  - `/routines` and `/routines/[id]` — First-class Routine Groups management, Today Sessions (with pull-forward/postpone/skip), All Routines, Session Runner, Consistency Heatmap, and dedicated Routine Detail subpage (last completed, avg actual vs estimate + 1-click calibration, on-time %, streak, recent occurrences history)
  - `/goals` — Weekly/monthly target and limit goals
  - `/categories` — Color-coded categories management
  - `/logout` — `POST`-only session invalidation action
- `src/routes/api/`: Focused JSON endpoints for client-driven flows and Sonner **Undo** actions:
  - `POST /api/sessions/start` — Focus-aware timer start (optional `todoId`, inline `newTodoTitle`, `stopActivityIds`)
  - `POST /api/sessions/[activityId]/stop` — Stop session with optional wrap-up payload (`notes`, `markTodoDone`, `nextTodoTitle`, `nextTodoPlannedDate`)
  - `POST /api/sessions/manual` — Used by `PomodoroStore` to persist completed blocks
  - `POST /api/todos/[id]/toggle` — Quick todo completion toggle / Undo
  - `POST /api/todos/[id]/reschedule` — Update or restore a todo's `plannedDate` (Undo postpone)
  - `POST /api/plan-items/[id]/toggle` — Toggle / Undo daily plan item completion
  - `POST /api/sleep` — Upsert nightly sleep log
  - `PATCH /api/user/schedule` — Update default wake time, bedtime, and sleep target
  - `POST /api/routines/complete-session` — Batch transactional completion from `SessionRunnerDialog`
  - `POST /api/routines/[id]/undo` — Undo latest routine completion (Sonner Undo & detail page)
  - `POST /api/routines/[id]/clear-schedule` — Clear postpone/pull schedule overrides (Sonner Undo)
  - `PATCH /api/routines/[id]/estimate` — 1-click estimate calibration in `SessionRunnerDialog` and `/routines/[id]`

---

## 3. Authentication & Multi-Tenant Security

### Session Lifecycle (`src/lib/server/auth/` + `src/hooks.server.ts`)

- **Passwords (`password.ts`)**: Salted `node:crypto` `scrypt` (`scrypt$<saltHex>$<hashHex>`) verified with constant-time `timingSafeEqual`. Works identically across Bun and Node runtimes with zero native addons.
- **Sessions (`session.ts`)**: Stateful PostgreSQL sessions (`auth_sessions` table). The browser receives a 32-byte random `base64url` token in an `HttpOnly`, `SameSite=Lax` cookie (`tt_session`); only its SHA-256 hash is stored in the database.
- **Sliding expiry**: 30-day TTL, automatically extended when fewer than 15 days remain.
- **Central guard (`src/hooks.server.ts`)**: `sequence(handleParaglide, handleAuth)` populates `event.locals.user` and `event.locals.sessionId`. Unauthenticated requests to protected pages redirect `303` to `/login`; unauthenticated requests to `/api/*` receive `401 JSON`.

### Anti-IDOR Invariant

Every service function in `src/lib/server/services/` takes `userId: string` as its first parameter and enforces ownership at the SQL level:

1. All `SELECT`, `UPDATE`, and `DELETE` queries filter with `and(eq(table.id, id), eq(table.userId, userId))`.
2. Any optional cross-entity reference (`categoryId`, `activityId`) is explicitly verified to belong to `userId` before insert/update.
3. Never trust client-supplied `userId` or `Referer` headers for redirects.

---

## 4. Adding a New Feature Module (Checklist)

1. Define Zod input schemas in `src/lib/schemas/<feature>.ts`.
2. Put pure calculations in `src/lib/server/domain/` (or `src/lib/domain/` if shared with client) and add unit tests in `tests/domain/`.
3. Implement `userId`-scoped Drizzle queries/mutations in `src/lib/server/services/<feature>.service.ts`.
4. Add UI strings to `messages/en.json` and run `bun run i18n:compile`.
5. Build focused components in `src/lib/components/<feature>/` and wire them in a thin `src/routes/(app)/<feature>/+page.svelte` + `+page.server.ts`.
6. Register navigation in `src/lib/components/layout/AppSidebar.svelte` and title in `TopHeader.svelte`.
