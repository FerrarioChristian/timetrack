<script lang="ts">
	import { page } from '$app/state';
	import * as Sidebar from '#lib/components/ui/sidebar/index.js';
	import { Separator } from '#lib/components/ui/separator/index.js';
	import ActiveTimerPill from './ActiveTimerPill.svelte';
	import type { ActiveSessionView } from '#lib/server/services/session.service.js';
	import * as m from '#lib/paraglide/messages.js';

	interface Props {
		activeSessions: ActiveSessionView[];
	}

	let { activeSessions }: Props = $props();

	let currentTitle = $derived.by(() => {
		const p = page.url.pathname;
		if (p === '/') return m.nav_dashboard();
		if (p.startsWith('/calendar')) return m.nav_calendar();
		if (p.startsWith('/stats')) return m.nav_stats();
		if (p.startsWith('/activities')) return m.nav_activities();
		if (p.startsWith('/routines')) return m.nav_routines();
		if (p.startsWith('/goals')) return m.nav_goals();
		if (p.startsWith('/categories')) return m.nav_categories();
		return m.app_name();
	});
</script>

<header
	class="sticky top-0 z-20 flex h-14 shrink-0 items-center justify-between gap-3 border-b bg-background/85 px-4 backdrop-blur-sm md:px-6"
>
	<div class="flex min-w-0 items-center gap-2.5">
		<Sidebar.Trigger class="-ml-1" />
		<Separator
			orientation="vertical"
			class="h-4 data-[orientation=vertical]:h-4 data-[orientation=vertical]:self-center"
		/>
		<span class="truncate text-sm font-medium tracking-tight">{currentTitle}</span>
	</div>

	<div class="flex items-center gap-2">
		<ActiveTimerPill {activeSessions} />
	</div>
</header>
