# Domain Logic & Testing Guide

All non-trivial algorithms are isolated as **pure TypeScript functions** with zero database or HTTP dependencies so they execute in milliseconds under `bun test`.

---

## 1. Pure Domain Modules

- **Shared (`src/lib/utils/` & `src/lib/domain/`)**:
  - `date.ts` — Timezone-safe `'YYYY-MM-DD'` helpers (`toLocalDateString`, `addDays`, `diffDays`, `getIsoWeekday`, `startOfIsoWeek`, `endOfIsoWeek`, `zonedDateTimeToUtc`, `addMinutesToHm`).
  - `duration.ts` — `formatDuration`, `formatMinutes`, `formatClock` (no 24h wrap), `formatMinSec`, `formatDeltaSeconds`.
  - `focus.ts` — 3-tier `FocusLevel` (`LOW`/`MEDIUM`/`HIGH`), `TimeSlot` metadata, `checkFocusCompatibility()` soft-conflict matrix.
  - `colors.ts` & `category-icons.ts` — Non-warning 8-color palette + 16 category icon keys.
  - `heatmap.ts` — 26w+ consistency grid and global/per-routine streaks (with today grace).
- **Server-only (`src/lib/server/domain/`)**:
  - `day-cycle.ts` — Overnight active-day resolution (`resolveActiveDay`, `getDayCycleOffsetMinutes`, `isAfterMidnightInDayCycle`).
  - `budget.ts` — Real-time Today pacing (`Awake time left`, `Scheduled done`, `Upcoming load`, `Free time left`, pace status).
  - `planner.ts` — Tomorrow capacity budget (`computePlannedDayBudget`: `LIGHT` / `BALANCED` / `HEAVY` / `OVERBOOKED`, `byFocus` mix) and `detectTimeBlockOverlaps()` (overnight-aware).
  - `recurrence.ts` & `projection.ts` — Routine evaluation (`DAYS_INTERVAL`, `WEEKLY_DAYS`, `postponedUntil`, `skippedUntil`, `pulledToDate`) and calendar/tomorrow range projection.
  - `duration.ts` & `stats.ts` — Midnight session splitting (`splitSessionByDay`), interval merging (`computeWallClockSecondsInRange` vs raw multitasked seconds), goals, and activity detail stats.

---

## 2. Critical Domain Semantics

### Overnight Day-Cycle vs. Calendar Stats

- If a user's `bedTime` wraps past midnight (e.g. `13:00 -> 04:00`), **Today** and **Tomorrow** keep the active day open until `bedTime + 2h` rollover (`day-cycle.ts`), ordering post-midnight scheduled items after `23:59` (`After midnight` badge).
- **Analytics (`/stats`) and Calendar (`/calendar`)** always use **true local calendar days** (`00:00–23:59` via `splitSessionByDay`) so historical charts never shift across days.

### Routine Recurrence & Atomic Undo

- `DAYS_INTERVAL` is floating (`lastCompletedDate + frequencyDays`); `WEEKLY_DAYS` is anchored to ISO weekdays `1..7`.
- Completing a routine linked to an `activityId` creates an `activity_session` linked via `routine_completions.linked_activity_session_id`, enabling atomic 1-click Undo (`undoLastRoutineCompletion()`).

---

## 3. Quality Gate & Testing Commands

```bash
bun test         # Unit tests in tests/domain/*.test.ts
bun run check    # Paraglide compile + svelte-kit sync + svelte-check (strict TS)
bun run lint     # Prettier check + ESLint (Svelte 5 + TypeScript)
bun run build    # Full production SSR + Client bundle verification
```

When fixing a bug in any domain calculation, **add a regression test in `tests/domain/` first**, then apply the fix.
