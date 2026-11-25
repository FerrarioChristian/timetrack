# Internationalization (i18n) Guide

TimeTrack uses **Paraglide JS** (`@inlang/paraglide-js`) for compile-time, 100% type-safe internationalization with zero runtime overhead.

---

## 1. Current Setup

- **Config**: `project.inlang/settings.json` (`baseLocale: "en"`, `locales: ["en"]`)
- **Message catalog**: `messages/en.json`
- **Generated output**: `src/lib/paraglide/` (gitignored; automatically compiled by `vite.config.ts` and `bun run i18n:compile`)
- **Hooks**:
  - `src/hooks.ts`: `reroute` using `deLocalizeUrl`
  - `src/hooks.server.ts`: `handleParaglide` replaces `%paraglide.lang%` and `%paraglide.dir%` in `src/app.html`

---

## 2. Using Messages in Components

```svelte
<script lang="ts">
	import * as m from '#lib/paraglide/messages.js';
</script>

<h1>{m.dashboard_title()}</h1><p>{m.dashboard_kpi_routines_estimated({ minutes: '25' })}</p>
```

### Naming Convention

Keep keys flat, lowercase `snake_case`, prefixed by domain:

- `common_*` — shared actions & labels (`common_save`, `common_cancel`, `common_delete`)
- `nav_*` — sidebar & header navigation
- `auth_*` — login & registration
- `dashboard_*`, `activities_*`, `activity_details_*`, `categories_*`, `goals_*`, `routines_*`, `runner_*`, `heatmap_*`, `calendar_*`, `pomodoro_*`, `timer_pill_*`

### Workflow After Adding Keys

1. Add the key to `messages/en.json` (and any other active `messages/<locale>.json`).
2. Run `bun run i18n:compile` (or `bun run check`, which runs `i18n:compile` automatically before `svelte-check`).
3. Use `m.<your_key>()` with full TypeScript autocomplete and parameter checking.

---

## 3. Adding a New Language (e.g. Italian `it`)

Adding Italian (or any other locale) takes 3 steps:

1. **Register the locale** in `project.inlang/settings.json`:
   ```json
   {
   	"baseLocale": "en",
   	"locales": ["en", "it"]
   }
   ```
2. **Create the translation file** `messages/it.json` by copying `messages/en.json` and translating the values (preserve `{placeholder}` names identically, e.g. `{count}`, `{minutes}`, `{days}`).
3. **Compile & verify**:
   ```bash
   bun run check
   ```
   Paraglide automatically falls back to `en` for any missing key and generates typed message functions.
4. _(Optional)_ Add a locale switcher button calling `setLocale('it')` from `#lib/paraglide/runtime.js` inside `AppSidebar.svelte`.
