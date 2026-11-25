# UI, Design System & Components Guide

## 1. Visual Language (Notion-Style Light & Dark)

- **Styling**: Tailwind CSS v4 CSS-first configuration in `src/routes/layout.css`.
- **Palette**: Neutral achromatic OKLCH tokens (`:root` light airy surface + `.dark` refined dark surface) with `mode-watcher` (`<ModeWatcher />` in `src/routes/+layout.svelte`).
- **Typography**: `@fontsource-variable/inter`. Always use `font-mono tabular-nums` on timers, durations, KPI numbers, and numeric table columns so live ticks never jitter.
- **Semantic Accents**:
  - Work / Targets: Blue (`blue-500`)
  - Routines / Completions: Emerald (`emerald-500`)
  - Plans / Events: Violet (`violet-500`)
  - Warnings / Overdue / Pomodoro: Amber (`amber-500`)
- **Category Palette**: Defined centrally in `src/lib/utils/colors.ts` (`CATEGORY_COLORS`, `getCategoryColor()`). Always use this helper so badges, dots, and charts share identical colors.
- **Icons**: Use `@lucide/svelte` via deep imports (`import Play from '@lucide/svelte/icons/play'`) for fast builds and tree-shaking. **Never use emojis in UI copy.**

---

## 2. `shadcn-svelte` Philosophy

Components are installed locally into `src/lib/components/ui/` via the official CLI and configured in `components.json` (`vega` preset, `neutral` base color, `#lib` aliases):

```bash
bunx shadcn-svelte@latest add <component-name>
```

- **Do not** manually re-implement accessible primitives (dialogs, sheets, alert dialogs, tooltips, dropdowns, sidebars). Use the installed `shadcn-svelte` components.
- **Import style**:
  - Multi-part components use namespace imports: `import * as Dialog from '#lib/components/ui/dialog/index.js';`
  - Single-part components use named imports: `import { Button } from '#lib/components/ui/button/index.js';`
- **Generated ignores**: `src/lib/components/ui/` and `src/lib/hooks/` are excluded from ESLint and Prettier checks so upstream CLI output stays clean.

---

## 3. Svelte 5 Runes & Component Modularity

Runes mode is **strictly enforced** in `vite.config.ts`. Follow these patterns:

- Use `$state`, `$derived`, `$props`, `$effect`, and `{#snippet}`.
- Prefer **writable `$derived`** (`let tab = $derived(data.initialTab)`) instead of `$state` + `$effect` sync (enforced by ESLint `svelte/prefer-writable-derived`).
- Avoid `{@const}` directly inside plain HTML elements (Svelte 5 requires `{@const}` to be an immediate child of `{#if}`, `{#each}`, `{#snippet}`, or a component; use `$derived` in `<script>` instead).
- **Thin pages**: Every `+page.svelte` coordinates state/dialogs and delegates rendering to small, single-purpose components under `src/lib/components/<feature>/`:
  - `layout/`: `AppSidebar`, `TopHeader`, `ActiveTimerPill`, `PomodoroOverlay`, `ThemeToggle`
  - `dashboard/`: `KpiGrid`, `ActiveSessionsStrip`, `WeeklyCategoryChart`, `TodayRoutinesPreview`
  - `activities/`: `ActivityCard`, `ActivityFormDialog`, `ActivityTrendChart`, `ManualSessionDialog`, `SessionHistoryTable`
  - `categories/`: `CategoryFormDialog`
  - `goals/`: `GoalCard`, `GoalFormDialog`
  - `routines/`: `RoutineFormDialog`, `RoutineRow`, `RoutineSessionGroup`, `RoutineTable`, `RoutineTimerDialog`, `SessionRunnerDialog`, `ConsistencyHeatmap`, `RoutineSessionChart`
  - `calendar/`: `CalendarToolbar`, `CalendarKpiStrip`, `CalendarMonthGrid`, `CalendarWeekGrid`, `DayAgendaSheet`, `PlanItemDialog`

---

## 4. App Shell, Sidebar & Global Timers

- **Sidebar (`AppSidebar.svelte`)**: Built with official `shadcn-svelte` `Sidebar.*` primitives (`collapsible="icon"`, `<Sidebar.Rail />`, `<Sidebar.Trigger />`).
  - Cookie persistence (`SIDEBAR_COOKIE_NAME = 'sidebar_state'`) is read in `src/routes/(app)/+layout.server.ts` to prevent hydration flash.
  - Built-in `Cmd/Ctrl+B` shortcut and automatic mobile Sheet drawer (auto-closed via `afterNavigate(() => sidebar.setOpenMobile(false))`).
  - Uses `{#snippet child({ props })}` for `<a href>` and `<button type="submit">` inside `Sidebar.MenuButton`.
- **Global Active Timer (`ActiveTimerPill.svelte`)**: Mounted in `TopHeader.svelte`, showing live ticking DB sessions (with instant Stop via `POST /api/sessions/[activityId]/stop`) and active Pomodoro countdowns across all routes.
- **Global Pomodoro (`src/lib/stores/pomodoro.svelte.ts` + `PomodoroOverlay.svelte`)**: Reactive Svelte 5 class store that survives client-side navigation and persists finished blocks via `POST /api/sessions/manual`.

---

## 5. Charts (`shadcn-svelte` Chart + `LayerChart`)

Charts wrap `layerchart` primitives (`BarChart`) inside `<Chart.Container config={chartConfig}>` with Svelte 5 `{#snippet tooltip()}` rendering `<Chart.Tooltip />`:

- Reference implementations:
  - `src/lib/components/dashboard/WeeklyCategoryChart.svelte`
  - `src/lib/components/activities/ActivityTrendChart.svelte`
  - `src/lib/components/routines/RoutineSessionChart.svelte`
- Always provide an explicit empty state when the dataset has zero values.
