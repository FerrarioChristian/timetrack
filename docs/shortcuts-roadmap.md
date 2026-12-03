# Keyboard Shortcuts & Command Palette Guide

Living architectural guide for TimeTrack's Linear-style & Vim-friendly keyboard shortcut system, Command Palette (`Mod+K`), and Cheatsheet (`?`).

---

## 1. Mental Model & Design Principles

- **Single Source of Truth**: Every shortcut is declared **once** in `src/lib/shortcuts/registry.ts` (`SHORTCUT_DEFS`). Keyboard execution, the `Mod+K` Command Palette, inline menu/search/button hints (`<ShortcutHint />`), and the `?` cheatsheet all read from this registry — never hardcode key labels in templates.
- **Zero Scattered Listeners**: Pages and feature components never call `window.addEventListener('keydown', ...)`. All global bindings run through one centralized engine (`KeyboardShortcutsProvider.svelte`) backed by `@tanstack/svelte-hotkeys`, while pages declaratively attach handlers via `useShortcuts(...)` or `createListNavigation(...)`.
- **Conflict-Free Vim + Linear Ergonomics**:
  - `G → <key>` chords navigate between routes (`T` Today, `M` Tomorrow, `C` Calendar, `S` Stats, `A` Activities, `R` Routines, `O` Goals, `L` Categories). Goals intentionally uses `G → O` so Vim `g g` (`list.first`) and `Shift+G` (`list.last`) never clash with navigation.
  - List navigation uses `j`/`k` (or `ArrowDown`/`ArrowUp`), `g g`, `Shift+G`, `Enter`, and `Esc` via `createListNavigation`.
  - Search bars (`FilterBar`, `CalendarToolbar`, `RoutineTable`) bind `/` to focus and `Esc` to blur cleanly so users can jump straight to `j`/`k` on filtered results.
  - Inline hints hide automatically on coarse-pointer / touch-only viewports (`hidden sm:inline-flex [@media(hover:none)]:hidden`).

---

## 2. Four Thin Layers

1. **Typed Definitions & Formatting (`src/lib/shortcuts/`)**
   - `registry.ts`: `ShortcutId`, `ShortcutScope`, `ShortcutGroup`, `SHORTCUT_DEFS`, and pure `resolveHighestPriorityShortcut(...)`.
   - `format.ts`: SSR-safe `isMacPlatform()`, `formatHotkeyTokens(...)`, `formatHotkeyInline(...)`, and `normalizeHotkeyKey(...)`.
   - Pure TypeScript with zero DOM side effects; covered by unit tests in `tests/domain/shortcuts.test.ts` (including US & Italian macOS `?` / `/` layout safety and scope-uniqueness invariants).

2. **Reactive Command Registry (`src/lib/stores/commands.svelte.ts`)**
   - `commandRegistry`: holds live runtime handlers (token-keyed so overlapping SvelteKit route transitions never clobber the incoming page's handlers), `paletteOpen`, `cheatsheetOpen`, and `pendingChord`.
   - `useShortcuts(handlers, { when })`: `$effect`-managed hook that registers page or selection handlers and automatically unregisters on unmount.

3. **Centralized Keyboard Engine (`src/lib/components/layout/KeyboardShortcutsProvider.svelte`)**
   - Mounted once inside `src/routes/(app)/+layout.svelte` alongside `CommandPalette.svelte` and `ShortcutsCheatsheetDialog.svelte`.
   - Deduplicates triggers across `SHORTCUT_DEFS` into one `createHotkeys` call and resolves conflicts dynamically by scope priority: **`modal` > `selection` > `page` > `global`**.
   - **Input & IME Guard**: suppresses bare keys and chords inside `<input>`, `<textarea>`, `<select>`, `[contenteditable]`, and IME composition. Exceptions: `Mod+K` always toggles the palette; `Esc` blurs focused inputs cleanly.
   - **Overlay Guard**: suppresses `selection`, `page`, and non-`Mod+K` `global` shortcuts whenever any Bits-UI Dialog, AlertDialog, Sheet, Popover, Select, DropdownMenu, or ContextMenu is open (`[data-state="open"]`).
   - **Sidebar `Mod+B`**: owned by shadcn's `Sidebar.Provider` (`metadataOnly: true` in `SHORTCUT_DEFS`) so it appears in `Mod+K` and `?` without registering a duplicate listener.

4. **Reusable Vim List Selection (`src/lib/stores/list-navigation.svelte.ts`)**
   - `createListNavigation({ getItems, getId, onOpen, when })` manages `selectedId` / `selectedItem`, auto-reconciles when filters remove the selected row, scrolls `[data-shortcut-row="<id>"]` into view (`block: 'nearest'`), and automatically registers `list.next`, `list.prev`, `list.first`, `list.last`, `list.open`, and `list.clear`.
   - Rows apply `SHORTCUT_ROW_CLASS` (`data-[selected=true]:bg-muted/50 data-[selected=true]:ring-1 ...`) so selection styling is uniform and never shifts layout.

---

## 3. How to Add a New Shortcut

1. **Add a localized label** in `messages/en.json` (`shortcut_<domain>_<action>`) and run `bun run i18n:compile`.
2. **Declare the definition** in `src/lib/shortcuts/registry.ts` (`ShortcutId` union + `SHORTCUT_DEFS` entry with `hotkey`, `scope`, `group`, `label`, and `palette`).
3. **Bind the handler** in the owning page/component with `useShortcuts({ '<id>': () => ... }, { when: () => ... })`.
4. **Surface inline hints** where users trigger the action with `<ShortcutHint id="<id>" variant="menu" />` (inside `<DropdownMenu.Shortcut>` / `<ContextMenu.Shortcut>`) or `variant="kbd"` (buttons/inputs). The `?` cheatsheet and `Mod+K` Command Palette pick it up automatically.
5. **Run the verification gate**: `bun test && bun run check && bun run lint` — `tests/domain/shortcuts.test.ts` automatically verifies hotkey uniqueness across scopes.
