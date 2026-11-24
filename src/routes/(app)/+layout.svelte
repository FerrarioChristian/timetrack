<script lang="ts">
	import * as Sidebar from '#lib/components/ui/sidebar/index.js';
	import AppSidebar from '#lib/components/layout/AppSidebar.svelte';
	import TopHeader from '#lib/components/layout/TopHeader.svelte';
	import PomodoroOverlay from '#lib/components/layout/PomodoroOverlay.svelte';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();
</script>

<Sidebar.Provider
	open={data.sidebarOpen}
	style="--sidebar-width: 15.5rem; --sidebar-width-icon: 3.25rem;"
>
	<AppSidebar user={data.user} dueRoutinesCount={data.dueRoutinesCount} />
	<Sidebar.Inset class="min-w-0">
		<TopHeader user={data.user} activeSessions={data.activeSessions} />
		<main class="mx-auto w-full max-w-[1360px] flex-1 px-4 py-6 md:px-8 md:py-7">
			{@render children()}
		</main>
	</Sidebar.Inset>
</Sidebar.Provider>

<PomodoroOverlay />
