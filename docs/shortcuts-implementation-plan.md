# Linear-Style & Vim-Friendly Keyboard Shortcuts — Agent Handoff Plan

> **Purpose**: Self-contained architectural specification and execution roadmap for implementing a maintainable, single-source-of-truth keyboard shortcut system in **TimeTrack** (`/Users/ferra/Developing/timetrack`).
>
> **Required Pre-Reading**: Before writing code, read `AGENTS.md`, `docs/shortcuts-roadmap.md`, `docs/ui.md`, `docs/architecture.md`, and `docs/internationalization.md`.

---

## 1. Goals & Non-Negotiable Constraints

1. **Single Source of Truth**: Every shortcut is declared **once** in a typed registry (`ShortcutId` → hotkey, scope, group, i18n label). Keyboard execution, the `Mod+K` Command Palette, inline hints (`<ContextMenu.Shortcut>`, `<DropdownMenu.Shortcut>`, search inputs, tooltips), and the `?` cheatsheet dialog all read from this registry — never hardcode key labels in UI templates.
2. **Linear-Style Visual Hints**:
   - Context menus (`ContextMenu.Shortcut`) and action dropdowns (`DropdownMenu.Shortcut`) display right-aligned key hints next to every shortcut-enabled action.
   - Search inputs (`FilterBar.svelte`) display a subtle `/` keycap that hides while focused or non-empty.
   - `TopHeader.svelte` displays a compact Command Palette trigger (`⌘K` / `Ctrl K`).
   - Sidebar tooltips and primary action buttons surface their shortcuts unobtrusively.
   - Shortcut hints are hidden on coarse-pointer / touch-only viewports (`hidden sm:inline-flex` / `@media (hover: hover)`).
3. **Vim-Friendly Ergonomics**:
   - List navigation uses `j` / `k` (down / up), `g g` (first item), `Shift+G` (last item), `Enter` (open/activate), and `Esc` (clear selection / blur input).
   - Sequential `G → <key>` chords for page navigation — carefully chosen so `g g` (jump to top of list) **never conflicts** with navigation chords (Goals uses `G → O`, Categories uses `G → L`).
   - Calendar week/month navigation uses `h` / `l` (previous / next period).
   - Reordering items in `Anytime Tomorrow` uses `Shift+J` / `Shift+K`.
4. **Zero Scattered Listeners & Strict Project Compliance**:
   - **No `window.addEventListener('keydown', ...)`** in pages or leaf components.
   - Use **Svelte 5 Runes strictly** (`$state`, `$derived`, `$props`, `$effect`, `{#snippet}`), `#lib/*` imports, and `shadcn-svelte` defaults (`--preset b27GcrRo`, `rhea` / `neutral`).
   - All user-facing labels go in `messages/en.json` via Paraglide (`import * as m from '#lib/paraglide/messages.js'`).
   - **Database safety**: Never reset or mutate the user's personal account; test live flows strictly with `demo` / `demo1234`.
   - Keep `docs/` in sync upon completion (update `docs/shortcuts-roadmap.md` into living documentation per `AGENTS.md` invariant #9).

---

## 2. Dependencies & UI Primitives to Install

Already installed in `src/lib/components/ui/`:

- `command` (`Command.Dialog`, `Command.Input`, `Command.List`, `Command.Group`, `Command.Item`, `Command.Shortcut`, `Command.Empty`)
- `context-menu` (`ContextMenu.Shortcut`)
- `dropdown-menu` (`DropdownMenu.Shortcut`)
- `dialog`, `tooltip`, `button`, `sidebar`

To install:

```bash
bun add @tanstack/svelte-hotkeys
bunx shadcn-svelte@latest add kbd
```

> **Note on existing shortcut**: `src/lib/components/ui/sidebar/context.svelte.ts` already handles `Mod+B` to toggle the sidebar. Do **not** duplicate its listener; register `Mod+B` as a read-only metadata entry (or invoke `useSidebar().toggle()` from Command Palette) so it appears accurately in `Mod+K` and `?`.

---

## 3. Core Architecture (4 Thin, Clean Layers)

### Layer 1 — Typed Shortcut Definitions & Formatter (`src/lib/shortcuts/`)

1. **`src/lib/shortcuts/registry.ts`** (pure TS, zero DOM/Svelte side effects — fully unit-testable):
   - Export `type ShortcutId = ...` (strict union of every command ID).
   - Export `type ShortcutScope = 'modal' | 'selection' | 'page' | 'global'`.
   - Export `type ShortcutGroup = 'General' | 'Navigation' | 'List & Vim' | 'Today' | 'Tomorrow' | 'Calendar' | 'Workspace'`.
   - Export `interface ShortcutDef`:
     ```ts
     export interface ShortcutDef {
     	id: ShortcutId;
     	hotkey: string | string[]; // e.g. 'Mod+K', 'J', 'Shift+G', ['G', 'T']
     	scope: ShortcutScope;
     	group: ShortcutGroup;
     	label: () => string; // Paraglide message getter
     	palette?: boolean; // Whether to surface in Mod+K palette
     	cheatsheet?: boolean; // Default true
     }
     ```
   - Export `SHORTCUT_DEFS: Record<ShortcutId, ShortcutDef>`.

2. **`src/lib/shortcuts/format.ts`** (pure TS, unit-testable):
   - `isMacPlatform(): boolean` (SSR-safe, checks `navigator.platform` / `userAgentData`).
   - `formatHotkeyTokens(hotkey: string | string[], isMac: boolean): string[][]`
     - Splits chords into steps and each step into keycap tokens:
       - `'Mod+K'` → `[['⌘', 'K']]` (macOS) or `[['Ctrl', 'K']]` (Win/Linux)
       - `['G', 'T']` → `[['G'], ['T']]`
       - `'Shift+J'` → `[['⇧', 'J']]`
       - `'Space'` → `[['Space']]`, `'Enter'` → `[['↵']]`, `'Escape'` → `[['Esc']]`, `'Backspace'` → `[['⌫']]`.
   - `formatHotkeyInline(hotkey: string | string[], isMac: boolean): string` for compact menu strings (e.g. `⌘K`, `G T`, `⇧P`).

### Layer 2 — Reactive Command Registry Store (`src/lib/stores/commands.svelte.ts`)

Svelte 5 class store (`export const commandRegistry = new CommandRegistry()`):

- Holds live runtime handlers (`Map<ShortcutId, { run: () => void | Promise<void>; when?: () => boolean }>`).
- Holds `paletteOpen = $state(false)` and `cheatsheetOpen = $state(false)`.
- Holds `pendingChord = $state<string | null>(null)` (optional subtle visual feedback when pressing `G` and waiting for the 2nd chord key).
- Provides a clean, leak-proof lifecycle helper for pages/components:
  ```ts
  export function useShortcuts(
  	handlers: Partial<Record<ShortcutId, () => void | Promise<void> | undefined>>,
  	options?: { when?: () => boolean }
  ): void;
  ```
  Internally uses `$effect` to register on mount/update and cleanly unregister on unmount/route leave.

### Layer 3 — Centralized Keyboard Engine (`src/lib/components/layout/KeyboardShortcutsProvider.svelte`)

Mounted **once** inside `src/routes/(app)/+layout.svelte`:

- Uses `@tanstack/svelte-hotkeys` (`createHotkey` / `createHotkeys`) to execute registered commands.
- **Input & IME Guard**:
  - Ignores bare keys and chords when `document.activeElement` is `<input>`, `<textarea>`, `<select>`, `[contenteditable="true"]`, or during IME composition (`e.isComposing`).
  - **Exceptions allowed inside inputs**:
    - `Mod+K` (always opens/closes Command Palette)
    - `Escape` (blurs focused search input cleanly)
- **Overlay Guard**:
  - Checks `document.querySelector('[data-state="open"][role="dialog"], [data-state="open"][role="alertdialog"], [data-state="open"][role="menu"], [data-state="open"][role="listbox"]')`.
  - When any Bits-UI Dialog, Sheet, Popover/Combobox, Select, DropdownMenu, or ContextMenu is open, suppresses all `selection`, `page`, and non-`Mod+K` `global` shortcuts so typing or pressing `j`/`k`/`c`/`p` inside modals or menus never leaks to the page behind!
- **Explicit Scope Priority**: `modal` > `selection` > `page` > `global`.
- **International Layout Safety (Italian / European Keyboards)**:
  - Verify `?` (which is `Shift+'` on IT macOS) and `/` (`Shift+7` on IT macOS) trigger reliably via `event.key` matching and do not break under `Shift`. Add explicit verification on both US and Italian key events.

### Layer 4 — Reusable Vim List Selection Engine (`src/lib/stores/list-navigation.svelte.ts`)

Avoid duplicating `j`/`k` selection state across 5+ pages by exposing one clean Svelte 5 factory:

```ts
export function createListNavigation<T>(config: {
	getItems: () => T[];
	getId: (item: T) => string;
	onOpen?: (item: T) => void;
});
```

Capabilities:

- Tracks `selectedId = $state<string | null>(null)` and derived `selectedItem` / `selectedIndex`.
- Auto-reconciles when filters change (if `selectedId` disappears from `getItems()`, resets to `null` instead of pointing to a stale item).
- Methods: `moveDown()`, `moveUp()`, `jumpFirst()`, `jumpLast()`, `clear()`, `select(id)`, `isSelected(id)`.
- Smooth scroll-into-view via a tiny DOM attribute convention: rows add `data-shortcut-row={item.id}` and `data-selected={nav.isSelected(item.id) || undefined}`. When `moveDown`/`moveUp`/`jumpFirst`/`jumpLast` runs, the controller scrolls `[data-shortcut-row="<id>"]` with `scrollIntoView({ block: 'nearest' })`.
- Consistent, subtle selected-row styling aligned with shadcn `rhea`:
  `data-[selected=true]:bg-muted/50 data-[selected=true]:ring-1 data-[selected=true]:ring-inset data-[selected=true]:ring-ring/40` (no loud colors, no layout shift).
- Mouse hover must **not** overwrite keyboard selection; clicking a row (or pressing `Esc`) updates/clears it predictably.

---

## 4. Complete Shortcut Map (Linear + Vim, Conflict-Free)

### A. Global & General (`scope: 'global'`)

| Shortcut | Command ID              | Action                             | Notes                                             |
| -------- | ----------------------- | ---------------------------------- | ------------------------------------------------- |
| `Mod+K`  | `general.palette`       | Open Command Palette               | Works everywhere, even from focused inputs        |
| `?`      | `general.cheatsheet`    | Open Keyboard Shortcuts cheatsheet | Respects Italian/US layout (`event.key === '?'`)  |
| `Mod+B`  | `general.toggleSidebar` | Toggle Sidebar                     | Existing shadcn Sidebar shortcut (surfaced in UI) |
| `/`      | `page.focusSearch`      | Focus search bar (`FilterBar`)     | `Esc` inside input clears/blurs cleanly           |

### B. Navigation Chords (`scope: 'global'`, Vim "go to" style)

| Chord     | Command ID       | Destination                           | Mnemonic                                              |
| --------- | ---------------- | ------------------------------------- | ----------------------------------------------------- |
| `G` → `T` | `nav.today`      | `/` (**Today**)                       | **T**oday                                             |
| `G` → `M` | `nav.tomorrow`   | `/tomorrow` (**Tomorrow**)            | to**M**orrow                                          |
| `G` → `C` | `nav.calendar`   | `/calendar` (**Calendar**)            | **C**alendar                                          |
| `G` → `S` | `nav.stats`      | `/stats` (**Statistics**)             | **S**tats                                             |
| `G` → `A` | `nav.activities` | `/activities` (**Activities**)        | **A**ctivities                                        |
| `G` → `R` | `nav.routines`   | `/routines` (**Routines**)            | **R**outines                                          |
| `G` → `O` | `nav.goals`      | `/goals` (**Goals**)                  | g**O**als / **O**bjectives _(avoids Vim `gg` clash!)_ |
| `G` → `L` | `nav.categories` | `/categories` (**Categories & Tags**) | **L**abels & Categories                               |

> **Why `G → O` instead of `G → G`?** Preserves classic Vim `g g` (jump to first item in list) alongside `Shift+G` (jump to last item in list) with zero ambiguity.

### C. Universal Vim List Navigation (`scope: 'page'` on list pages)

| Shortcut          | Command ID   | Action                                                   |
| ----------------- | ------------ | -------------------------------------------------------- |
| `J` / `ArrowDown` | `list.next`  | Select next item                                         |
| `K` / `ArrowUp`   | `list.prev`  | Select previous item                                     |
| `G` → `G`         | `list.first` | Jump to first item (Vim `gg`)                            |
| `Shift+G`         | `list.last`  | Jump to last item (Vim `G`)                              |
| `Enter`           | `list.open`  | Open detail page / primary edit dialog for selected item |
| `Escape`          | `list.clear` | Clear row selection                                      |

### D. Page-Scoped Actions (`scope: 'page'`)

| Page           | Shortcut | Command ID           | Action                                                                                                                                                                               |
| -------------- | -------- | -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| All CRUD pages | `C`      | `page.create`        | Create primary item (`/tomorrow` Activity Block, `/calendar` Plan Item, `/activities` Activity, `/activities/[id]` Todo, `/routines` Routine, `/goals` Goal, `/categories` Category) |
| `/calendar`    | `H`      | `calendar.prev`      | Previous week / month (Vim left)                                                                                                                                                     |
| `/calendar`    | `L`      | `calendar.next`      | Next week / month (Vim right)                                                                                                                                                        |
| `/calendar`    | `T`      | `calendar.today`     | Jump to Today                                                                                                                                                                        |
| `/calendar`    | `W`      | `calendar.viewWeek`  | Switch to Week view                                                                                                                                                                  |
| `/calendar`    | `M`      | `calendar.viewMonth` | Switch to Month view                                                                                                                                                                 |

### E. Selection-Scoped Row Actions (`scope: 'selection'`, active when a row is selected)

#### Today (`/`) — `TodayAgendaRow.svelte`

| Shortcut       | Command ID               | Action                                     | Shown in Menu? |
| -------------- | ------------------------ | ------------------------------------------ | -------------- |
| `Space` or `X` | `today.complete`         | Complete / toggle selected item            | Yes            |
| `S`            | `today.timer`            | Start / Stop timer (or open Routine Timer) | Yes            |
| `T`            | `today.changeTime`       | Change start time                          | Yes            |
| `P`            | `today.postponeTomorrow` | Postpone to tomorrow                       | Yes            |
| `Shift+P`      | `today.postponeDate`     | Postpone until specific date...            | Yes            |
| `Shift+S`      | `today.skipRoutine`      | Skip routine occurrence (routines only)    | Yes            |

#### Tomorrow (`/tomorrow`) — `TomorrowPlanRow.svelte`

| Shortcut    | Command ID                | Action                                                             | Shown in Menu?     |
| ----------- | ------------------------- | ------------------------------------------------------------------ | ------------------ |
| `A`         | `tomorrow.snapAfterPrev`  | **Start after previous (`HH:MM`)** (scheduled rows when available) | Yes                |
| `T`         | `tomorrow.changeTime`     | Set / change start time                                            | Yes                |
| `D`         | `tomorrow.editDuration`   | Edit duration (`Duration (min)`)                                   | Yes                |
| `P`         | `tomorrow.pushNextDay`    | Push to day after (`+1d`)                                          | Yes                |
| `Shift+P`   | `tomorrow.moveDate`       | Move to specific date...                                           | Yes                |
| `Shift+J`   | `tomorrow.moveDown`       | Reorder item down (`Anytime Tomorrow` todos/blocks)                | Tooltip/Cheatsheet |
| `Shift+K`   | `tomorrow.moveUp`         | Reorder item up (`Anytime Tomorrow` todos/blocks)                  | Tooltip/Cheatsheet |
| `Backspace` | `tomorrow.removeOrUnplan` | Delete block/event, unplan todo to backlog, or skip routine        | Yes                |

#### Activities (`/activities`) & Routines (`/routines`)

| Shortcut       | Command ID            | Action                             | Shown in Menu? |
| -------------- | --------------------- | ---------------------------------- | -------------- |
| `S`            | `workspace.timer`     | Start / Stop timer                 | Yes            |
| `Space` or `X` | `routines.complete`   | Complete routine (`/routines`)     | Yes            |
| `E`            | `workspace.edit`      | Edit selected Activity / Routine   | Yes            |
| `F`            | `activities.favorite` | Toggle favorite (`/activities`)    | Yes            |
| `P`            | `routines.postpone`   | Postpone to tomorrow (`/routines`) | Yes            |

---

## 5. Linear-Style Inline Hint Components & UI Surfaces

### 1. Reusable `<ShortcutHint />` (`src/lib/components/shared/ShortcutHint.svelte`)

Props:

- `id: ShortcutId` — looks up `SHORTCUT_DEFS[id].hotkey` automatically.
- `variant?: 'kbd' | 'menu' | 'command'` (default `'kbd'`):
  - `'kbd'`: renders shadcn `<Kbd>` / `<Kbd.Group>` keycaps (for search inputs, headers, tooltips, cheatsheet). For chords like `['G', 'T']`, renders `<Kbd>G</Kbd><span class="text-muted-foreground/60">then</span><Kbd>T</Kbd>` (or compact adjacent `<Kbd>G</Kbd><Kbd>T</Kbd>`).
  - `'menu'`: renders inside `<DropdownMenu.Shortcut>` or `<ContextMenu.Shortcut>` with crisp right-aligned styling (`G T`, `⇧P`, `T`, `A`).
  - `'command'`: renders inside `<Command.Shortcut>` inside the `Mod+K` palette.

### 2. Where Hints Must Appear

1. **Context Menus & Action Dropdowns**:
   - `TodayAgendaRow.svelte` (both `DropdownMenu.Content` and `ContextMenu.Content`)
   - `TomorrowPlanRow.svelte` (both `DropdownMenu.Content` and `ContextMenu.Content`)
   - `ActivityGroupList.svelte` / `ActivityRow` & `RoutineRow`
   - Calendar `ContextMenu` items where applicable
   - Example:
     ```svelte
     <ContextMenu.Item onclick={() => onSnapToTime(item, snapAfterTime)}>
     	<ArrowDownToLine class="size-4" />
     	Start after previous ({snapAfterTime})
     	<ContextMenu.Shortcut>
     		<ShortcutHint id="tomorrow.snapAfterPrev" variant="menu" />
     	</ContextMenu.Shortcut>
     </ContextMenu.Item>
     ```
2. **Search Inputs (`src/lib/components/shared/FilterBar.svelte`)**:
   - Bind an `inputEl: HTMLInputElement | null` ref inside `FilterBar.svelte`.
   - Auto-register `page.focusSearch` (`/`) via `useShortcuts` whenever `showSearch` is true (so every page using `FilterBar` gets `/` for free!).
   - Render `<ShortcutHint id="page.focusSearch" />` positioned at the right side of the search input; hide while the input is focused or has text.
   - Pressing `Escape` inside the search input clears text (if non-empty) or blurs the input.
3. **TopHeader (`src/lib/components/layout/TopHeader.svelte`)**:
   - Add a compact, subtle Command Palette trigger button (`Search or jump...` + `<ShortcutHint id="general.palette" />`) right next to `ActiveTimerPill` (using `Button` `variant="outline"` `size="sm"`).
4. **Sidebar (`src/lib/components/layout/AppSidebar.svelte`)**:
   - Add a `Keyboard shortcuts` item in `Sidebar.Footer` (above Theme Toggle) with `?` hint, and include the chord hint in collapsed sidebar tooltips (e.g. `Today · G T`).
5. **Command Palette (`src/lib/components/layout/CommandPalette.svelte`)**:
   - Built with installed `Command.Dialog`.
   - Groups:
     - **Navigation** (all 8 routes with `G T`, `G M`, … shortcuts)
     - **Current Page Actions** (dynamically derived from currently registered `page` / `selection` commands!)
     - **Quick Jump — Activities & Routines** (provide lightweight `{ id, name, categoryColor }[]` from `(app)/+layout.server.ts` or lazy `/api/command-palette` endpoint so users can type `"Portfolio"` or `"Morning"` and jump straight to `/activities/[id]` or `/routines/[id]` or start a timer!)
     - **Preferences & Help** (`Toggle Theme`, `Toggle Sidebar`, `Keyboard Shortcuts`)
6. **Cheatsheet Dialog (`src/lib/components/layout/ShortcutsCheatsheetDialog.svelte`)**:
   - Built with `Dialog.Root`, opened by `?` or via the Sidebar/Palette.
   - Dynamically iterates over `Object.values(SHORTCUT_DEFS)` grouped by `group`, rendering clean two-column rows (`label` on left, `<Kbd>` sequence on right). Zero manual syncing ever needed.

---

## 6. Phased Execution Plan

### Phase 1 — Core Engine, Global Chords, Palette & Cheatsheet

1. Install `@tanstack/svelte-hotkeys` and `bunx shadcn-svelte@latest add kbd`.
2. Add Paraglide strings for shortcuts/palette/cheatsheet to `messages/en.json`.
3. Create `src/lib/shortcuts/registry.ts`, `src/lib/shortcuts/format.ts`, and `src/lib/stores/commands.svelte.ts`.
4. Create `ShortcutHint.svelte`, `KeyboardShortcutsProvider.svelte`, `CommandPalette.svelte`, and `ShortcutsCheatsheetDialog.svelte`.
5. Mount provider, palette, and cheatsheet in `src/routes/(app)/+layout.svelte`; add quick-jump data in `src/routes/(app)/+layout.server.ts`; add `⌘K` trigger to `TopHeader.svelte` and `?` entry/tooltip chords to `AppSidebar.svelte`.
6. Write unit tests in `tests/domain/shortcuts.test.ts` covering `formatHotkeyTokens`, `formatHotkeyInline`, chord uniqueness (no duplicate active hotkeys within the same scope!), and scope resolution.

### Phase 2 — `FilterBar` (`/`), Vim List Navigation (`j`/`k`), Today & Tomorrow

1. Create `src/lib/stores/list-navigation.svelte.ts`.
2. Upgrade `FilterBar.svelte` with `/` focus shortcut, `<Kbd>/</Kbd>` right-aligned hint, and `Escape` blur/clear behavior.
3. Wire `createListNavigation` + `useShortcuts` into:
   - `src/routes/(app)/+page.svelte` + `TodayAgendaRow.svelte` (all scheduled + flexible items in one contiguous selectable list, plus `<DropdownMenu.Shortcut>` / `<ContextMenu.Shortcut>` hints).
   - `src/routes/(app)/tomorrow/+page.svelte` + `TomorrowPlanRow.svelte` (including `A` for `Start after previous`, `Shift+J`/`Shift+K` reorder in `Anytime Tomorrow`, `C` quick add, and menu shortcut hints).

### Phase 3 — Calendar & Workspace Pages

1. Wire `/calendar` (`H`/`L` prev/next, `T` today, `W`/`M` week/month, `C` new item, plus menu hints).
2. Wire `/activities`, `/activities/[id]`, `/routines`, `/goals`, and `/categories` (`j`/`k`/`gg`/`Shift+G`/`Enter`/`C`, plus row action shortcuts `S`, `E`, `F`, `P`, `Space` and inline menu hints).

### Phase 4 — Docs & Verification Gate

1. Update `docs/shortcuts-roadmap.md` to document the implemented architecture, registry pattern, and how to add new shortcuts cleanly.
2. Run full verification gate:
   ```bash
   bun run format && bun test && bun run check && bun run lint && bun run build
   ```
3. Verify live in browser on `http://localhost:3000` (using `demo` / `demo1234` **only**):
   - `Mod+K` opens/closes Command Palette from both page body and focused inputs; fuzzy-jumping to a route or Activity works.
   - `?` opens Cheatsheet; `Esc` closes it.
   - `G` → `M` navigates to `/tomorrow`; `G` → `T` navigates back to `/`; `G` → `C` navigates to `/calendar`.
   - `/` focuses `FilterBar` search; typing inside search does **not** trigger `j`/`k`/`c`/`g` shortcuts; `Esc` blurs.
   - On `/tomorrow`: `j`/`k`/`gg`/`Shift+G` move row selection smoothly; `A` triggers `Start after previous` with Undo; `T`/`D` open start-time / duration dialogs; while any dialog or context menu is open, bare shortcuts do not fire.
   - Inspect context menus and dropdown menus on `/` and `/tomorrow` to confirm right-aligned Linear-style shortcut hints render cleanly with zero console or HTTP errors.
