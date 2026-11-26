# Domain Logic & Testing Guide

All non-trivial algorithms are isolated as **pure TypeScript functions** with zero database or HTTP dependencies so they execute in milliseconds under `bun test`.

---

## 1. Pure Domain Modules

| File                                  | Scope                                    | Responsibilities                                                                                                                                              |
| ------------------------------------- | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/lib/utils/date.ts`               | Shared                                   | Timezone-safe `'YYYY-MM-DD'` helpers (`toLocalDateString`, `addDays`, `diffDays`, `getIsoWeekday`, `startOfIsoWeek`, `endOfIsoWeek`, `zonedDateTimeToUtc`)    |
| `src/lib/utils/duration.ts`           | Shared                                   | `formatDuration`, `formatMinutes`, `formatClock` (no 24h wrap), `formatMinSec`, `formatDeltaSeconds` (`+3m 05s`)                                              |
| `src/lib/utils/focus.ts`              | Shared                                   | 3-tier `FocusLevel` (`LOW`/`MEDIUM`/`HIGH`), `TimeSlot` metadata, and `checkFocusCompatibility()` soft-conflict matrix                                        |
| `src/lib/domain/heatmap.ts`           | Shared (re-exported in `server/domain/`) | `buildConsistencyHeatmap()` — 26w+ grid without truncating current week; computes global and per-routine `currentStreak` (with today grace) & `longestStreak` |
| `src/lib/server/domain/duration.ts`   | Server                                   | `clipSessionSecondsToRange()`, `splitSessionByDay()`, `mergeTimeIntervals()`, `computeWallClockSecondsInRange()`, `computeRawSecondsInRange()`                |
| `src/lib/server/domain/budget.ts`     | Server                                   | `computeClockSpanMinutes()` and `computeDailyBudget()` — waking capacity from sleep log/target, 🔴/🟡/🟢 planned split, free space, multitask bonus           |
| `src/lib/server/domain/recurrence.ts` | Server                                   | `computeNextDueDate()`, `computeSkipUntilDate()`, `evaluateRoutine()` (with `postponedUntil`, `skippedUntil`, `pulledToDate`), `describeRecurrence()`         |
| `src/lib/server/domain/projection.ts` | Server                                   | `projectRoutinesForRange()` — merges past completions, today due/overdue/pulled, and future occurrences over any Month/Week window                            |
| `src/lib/server/domain/stats.ts`      | Server                                   | `computeDashboardStats()` (wall-clock + raw), `computeGoalProgress()` (`TARGET` & `LIMIT`), `computeActivityDetailStats()` (14-day trend + session avg)       |

---

## 2. Critical Domain Semantics

### Timezone & Midnight Splitting

- Calendar days are ALWAYS `'YYYY-MM-DD'` strings computed via `Intl.DateTimeFormat('en-CA', { timeZone })`.
- A session running from `23:00` to `01:30` next day is split cleanly into `1h` on Day 1 and `1h 30m` on Day 2 (`splitSessionByDay`).
- Dashboard weekly totals and Goal progress fetch sessions starting up to 1 day before the period boundary and clip them with `clipSessionSecondsToRange` so Sunday-night sessions crossing into Monday are never lost.

### Routine Recurrence (`recurrence.ts`)

- **`DAYS_INTERVAL` (floating)**: Next due date is `lastCompletedDate + frequencyDays` (relative to when you actually did it). Never-completed routines are `DUE_TODAY`.
- **`WEEKLY_DAYS` (anchored)**: ISO weekdays `1` (Mon) .. `7` (Sun).
  - Completed today -> next scheduled weekday from tomorrow.
  - Not completed today and today is a target weekday -> `DUE_TODAY`.
  - Otherwise scans `lastCompletedDate + 1 .. yesterday` for the earliest missed weekday (`OVERDUE`), else next upcoming weekday (`UPCOMING`).

### Dual-Mode Session Runner (`SessionRunnerDialog.svelte`)

- **Calibration Mode (Manual — Default)**: Count-up stopwatch, **never auto-advances**, supports skipping steps, and shows a calibration summary comparing Estimated vs Actual vs Delta with a 1-click **"Set Xm"** button (`PATCH /api/routines/[id]/estimate`).
- **Flow Mode (Auto-Advance)**: Countdown based on `estimatedMinutes`, automatically advances at `00:00`, with Pause/Resume and `+1 min` extend controls.
- Both modes save completed steps atomically via `POST /api/routines/complete-session`.

### Atomic Routine Undo

- Completing a routine linked to an `activityId` with positive duration creates an `activity_session` and stores its ID in `routine_completions.linked_activity_session_id`.
- `undoLastRoutineCompletion()` deletes both the latest completion and its linked `activity_session`, then restores `routines.last_completed_at` / `last_completed_date` to the prior completion.

---

## 3. Quality Gate & Testing Commands

```bash
bun test         # Unit tests in tests/domain/*.test.ts (runs in ~150ms)
bun run check    # Paraglide compile + svelte-kit sync + svelte-check (strict TS)
bun run lint     # Prettier check + ESLint (Svelte 5 + TypeScript)
bun run build    # Full production SSR + Client bundle verification
```

### Existing Test Coverage (`tests/domain/`)

- `recurrence.test.ts` — `DAYS_INTERVAL` & `WEEKLY_DAYS` edge cases + labels
- `projection.test.ts` — Historical + today + future calendar routine projections
- `heatmap.test.ts` — 26-week grid + global & per-routine streak recalculation
- `duration-and-stats.test.ts` — >24h clock formatting, midnight splitting, Sunday-night week clipping, `TARGET`/`LIMIT` goals, active-session average exclusion
- `password-and-session.test.ts` — Salted `scrypt` hashing & SHA-256 session token utilities

When fixing a bug in any domain calculation, **add a regression test in `tests/domain/` first**, then apply the fix.
