# UI, Design System & Components Guide

## 1. Visual Language & Active Preset (`--preset b27GcrRo`)

- **Styling**: Tailwind CSS v4 CSS-first configuration in `src/routes/layout.css`, generated cleanly via:
  ```bash
  bunx shadcn-svelte@latest init --preset b27GcrRo
  ```
- **Preset Configuration** (`components.json`):
  - `style`: `rhea`
  - `baseColor`: `neutral`
  - `menuColor`: `default`
  - `menuAccent`: `subtle`
  - `iconLibrary`: `lucide`
- **Dark / Light Mode**: Managed by `mode-watcher` (`<ModeWatcher />` in `src/routes/+layout.svelte`) using the untouched preset OKLCH tokens in `src/routes/layout.css`.
- **Typography**: `@fontsource-variable/inter`. Always use `font-mono tabular-nums` on timers, durations, KPI numbers, and numeric table columns so live ticks never jitter.
- **Semantic Accents**:
  - Work / Targets: Blue (`blue-500`)
  - Routines / Completions: Emerald (`emerald-500`)
  - Plans / Events: Violet (`violet-500`)
  - Warnings / Overdue / Pomodoro: Amber (`amber-500`)
- **Category Palette**: Defined centrally in `src/lib/utils/colors.ts` (`CATEGORY_COLORS`, `getCategoryColor()`). Always use this helper so badges, dots, and charts share identical colors.
- **Icons**: Use `@lucide/svelte` via deep imports (`import Play from '@lucide/svelte/icons/play'`) for fast builds and tree-shaking. **Never use emojis in UI copy.**

---

## 2. `shadcn-svelte` Philosophy — Keep Defaults First

> **Strict UI Rule**: When building or updating UI, **stay as close to `shadcn-svelte`'s default styles, tokens, and component props as possible**. Only introduce custom styling when strictly necessary for a real functional or layout need.

Components are installed locally into `src/lib/components/ui/` via the official CLI:

```bash
bunx shadcn-svelte@latest add <component-name>
```

### Do / Don't Guidelines

- **Use installed primitives instead of custom HTML controls**: Use `Select`, `Combobox`, `DatePicker`, `TimePicker`, `TagPicker` (`src/lib/components/shared/*`, built on shadcn `Popover`, `Command`, and `Calendar`), `Breadcrumb`, `Alert`, `Tabs`, `Progress`, `Dialog`, `AlertDialog`, `Sheet`, `Popover`, `Tooltip`, `Checkbox`, `Switch`, `Table`, and `Card` rather than raw `<select>`, native `<input type="date">`/`<input type="time">`, custom segmented buttons, or hand-rolled modals/progress bars.
- **Select vs. Combobox**: Keep `Select` for small fixed enums (≤4 static options like Focus Levels, Time Slots, Goal Period/Type/Scope). Use searchable `Combobox` for any dynamic or user-growing list (Categories, Routine Groups, Activities, Routines, Project Todos).
- **Avoid over-cardification**: Do **not** wrap every list or metric block in a `<Card.Root>`. Prefer clean flat `<section>` blocks with crisp headings, `border-y`/`border-t`, and `divide-y` rows; reserve `Card` for genuinely distinct grouped containers (such as Routine Session Groups or chart cards).
- **Sonner toasts with Undo**: Use neutral shadcn `<Toaster />` (without `richColors`) and prefer `toastWithUndo()` (`src/lib/utils/toast.ts`) with a 1-click **Undo** action button for reversible user actions (completing/postponing/skipping/pulling routines, toggling/postponing todos, toggling plan items).
- **Use built-in variants and sizes**: Use `Button` sizes (`default`, `sm`, `xs`, `lg`, `icon`, `icon-sm`, `icon-xs`) and `AlertDialog.Action` `variant="destructive"` instead of overriding dimensions (`h-5`, `h-6`, `size-6`, `size-7`) or button colors (`bg-destructive text-white`) via `class`.
- **Preserve preset typography & surfaces**: Do **not** add arbitrary micro-sizes (`text-[10px]`, `text-[11px]`), custom `shadow-none`/`shadow-xs`, custom `border-border/80`, or custom active colors on `Sidebar.MenuButton` (keep `menuAccent: "subtle"` intact). Leave `src/routes/layout.css` at its preset defaults unless the user explicitly asks for a theme token change.
- **Respect `rhea` structural conventions**:
  - `Card.Root` already provides `rounded-[min(var(--radius-4xl),24px)]`, `ring-1 ring-foreground/10`, and `py-(--card-spacing)`. When placing `<Table.Root>` inside a card, wrap it in `<Card.Content>`, and do **not** add `p-4`/`pt-6` to `<Card.Content>` (which causes double vertical padding). For flat tables outside cards, use `<div class="overflow-hidden rounded-2xl border">`. For hover emphasis on clickable cards, use `ring-*` rather than `border-*`.
  - `Select.Content` viewport and `DropdownMenu.Content` include `p-1.5` inner padding so rounded items sit concentrically inside outer popovers without touching the border.
  - `Sheet.Content` has zero outer padding while `Sheet.Header` has `p-6`: give scrollable Sheet body containers matching horizontal padding (`px-6`) and leave right clearance (`pr-14`) on headers with action buttons so they don't collide with the close button.
  - `Sidebar.Separator` needs `class="mx-0"` because Tailwind v4's `data-horizontal:w-full` overrides `w-auto`.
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
  - `layout/`: `AppSidebar`, `TopHeader` (with shadcn `Breadcrumb`), `ActiveTimerPill`, `PomodoroOverlay`, `StartSessionDialog`, `FocusConflictDialog`, `SessionWrapUpDialog`, `ThemeToggle`
  - `shared/`: `Combobox`, `DatePicker` (shadcn `Calendar` + `Popover`), `TimePicker` (24h `Popover` picker with flexible typing), `TagPicker` (searchable/creatable context tags)
  - `dashboard/`: `DailyBudgetCard`, `ActiveSessionsStrip`, `WeeklyCategoryChart` (sleep prompt renders conditionally on Today via shadcn `Alert` only when today's sleep is unlogged)
  - `stats/`: `FocusBreakdownCard`, `SleepTrendChart`
  - `sleep/`: `SleepLogDialog`, `ScheduleSettingsDialog`
  - `activities/`: `ActivityGroupList`, `ActivityFormDialog`, `ActivityTodosPanel`, `ActivityTrendChart`, `ManualSessionDialog`, `SessionHistoryTable`
  - `categories/`: `CategoryFormDialog`
  - `goals/`: `GoalCard`, `GoalFormDialog`
  - `routines/`: `RoutineFormDialog`, `RoutineGroupDialog`, `RoutineGroupsManagerDialog`, `RoutineRow`, `RoutineSessionGroup`, `RoutineTable`, `RoutineTimerDialog`, `SessionRunnerDialog`, `ConsistencyHeatmap`, `RoutineSessionChart`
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
- **Multi-color bars gotcha**: In `layerchart`'s `BarChart`, bind `c="category"` + `cRange={colorRange}` (an array of hex strings aligned with the data) rather than passing a raw hex field name to `c="..."`.
