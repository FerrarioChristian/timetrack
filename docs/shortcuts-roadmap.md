# Keyboard Shortcuts & Command Palette Roadmap

Architectural reference for adding Linear-style keyboard navigation and quick commands to TimeTrack without listener conflicts or duplicated definitions.

## Recommended Stack

Combine two thin layers:

1. **Low-level keyboard engine — `@tanstack/svelte-hotkeys`**
   - Cross-platform `Mod` modifier (`Cmd` on macOS, `Ctrl` on Windows/Linux).
   - Native sequential chord support (e.g. `['G', 'T']`, `['G', 'R']`) with timeout/reset.
   - Built-in input/textarea/contenteditable guards, IME composition handling, and international keyboard layout resilience (including Italian layouts for `?`, `/`, etc.).
   - Svelte 5 lifecycle integration (`createHotkey`, `createHotkeys`) with automatic cleanup and contextual scopes.

2. **High-level Command Registry — `src/lib/stores/commands.svelte.ts`**
   - Single source of truth shared across:
     - Keyboard execution (via `@tanstack/svelte-hotkeys`)
     - **Command Palette (`Mod+K`)** built with shadcn `Command` (`src/lib/components/ui/command/`)
     - Shortcut hints in menus (`<DropdownMenu.Shortcut>` / `<ContextMenu.Shortcut>`)
     - Auto-generated **Keyboard Shortcuts cheatsheet (`?`)** dialog.

## Core Design Rules

- **No scattered `window.addEventListener('keydown', ...)` calls** in leaf components.
- **Explicit Scope Priority Stack**:
  1. `modal` / `palette` (intercepts `Escape`, arrows, `Enter` and blocks lower scopes)
  2. `selection` (focused/selected row via `J`/`K` → `E` Edit, `P` Postpone, `Space` Complete)
  3. `page` (route-specific actions, e.g. `C` creates a Routine on `/routines` or an Activity on `/activities`)
  4. `global` (`Mod+K`, `G → T` Today, `G → A` Activities, `G → R` Routines, `G → C` Calendar, `G → S` Stats, `?` Help)
- **Overlay Guard**: Ignore bare-key shortcuts when a Radix/Bits-UI Dialog, AlertDialog, Popover, Select, or ContextMenu is open (`[data-state="open"][role="dialog"], [role="menu"]`).
- **Declarative Command Definition**:

```ts
export interface AppCommand {
	id: string;
	label: string;
	group: 'Navigation' | 'Actions' | 'Timer' | 'Selection';
	hotkey?: string | string[]; // e.g. 'Mod+K' or ['G', 'R']
	scope: 'global' | 'page' | 'selection' | 'modal';
	when?: () => boolean;
	run: () => void | Promise<void>;
}
```

## Planned Initial Shortcuts

- `Mod+K` — Open Command Palette (jump to any page, activity, routine, or action)
- `G` then `T` / `A` / `R` / `C` / `G` / `S` — Navigate to Today / Activities / Routines / Calendar / Goals / Statistics
- `C` — Create new item in current page context
- `/` — Focus search/filter bar
- `J` / `K` — Move selection down / up in lists
- `Space` / `Enter` — Complete/toggle or open details on selected item
- `P` — Postpone selected item
- `?` — Open Keyboard Shortcuts cheatsheet
