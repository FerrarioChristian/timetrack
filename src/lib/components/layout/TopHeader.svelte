<script lang="ts">
	import { page } from '$app/state';
	import * as Sidebar from '#lib/components/ui/sidebar/index.js';
	import { Separator } from '#lib/components/ui/separator/index.js';
	import ActiveTimerPill from './ActiveTimerPill.svelte';
	import type { ActiveSessionView } from '#lib/server/services/session.service.js';
	import type { SessionUser } from '#lib/server/auth/session.js';
	import * as m from '#lib/paraglide/messages.js';

	interface Props {
		user: SessionUser;
		activeSessions: ActiveSessionView[];
	}

	let { user, activeSessions }: Props = $props();

	let currentTitle = $derived.by(() => {
		const p = page.url.pathname;
		if (p === '/') return m.nav_dashboard();
		if (p.startsWith('/calendar')) return m.nav_calendar();
		if (p.startsWith('/activities')) return m.nav_activities();
		if (p.startsWith('/routines')) return m.nav_routines();
		if (p.startsWith('/goals')) return m.nav_goals();
		if (p.startsWith('/categories')) return m.nav_categories();
		return m.app_name();
	});

	let initials = $derived(user.username.slice(0, 2).toUpperCase());
</script>

<header
	class="sticky top-0 z-20 flex h-13 shrink-0 items-center justify-between gap-3 border-b bg-background/85 px-4 backdrop-blur-sm md:px-6"
>
	<div class="flex min-w-0 items-center gap-2">
		<Sidebar.Trigger class="-ml-1" />
		<Separator orientation="vertical" class="h-4" />
		<span class="truncate text-sm font-medium tracking-tight">{currentTitle}</span>
	</div>

	<div class="flex items-center gap-3">
		<ActiveTimerPill {activeSessions} />
		<div
			class="hidden size-7 items-center justify-center rounded-full bg-muted text-xs font-semibold text-foreground sm:flex"
			title={user.username}
		>
			{initials}
		</div>
	</div>
</header>
