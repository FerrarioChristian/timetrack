<script lang="ts">
	import * as Sidebar from '#lib/components/ui/sidebar/index.js';
	import AppSidebar from '#lib/components/layout/AppSidebar.svelte';
	import TopHeader from '#lib/components/layout/TopHeader.svelte';
	import PomodoroOverlay from '#lib/components/layout/PomodoroOverlay.svelte';
	import RoutineTimerDialog from '#lib/components/routines/RoutineTimerDialog.svelte';
	import FocusConflictDialog from '#lib/components/layout/FocusConflictDialog.svelte';
	import StartSessionDialog from '#lib/components/layout/StartSessionDialog.svelte';
	import SessionWrapUpDialog from '#lib/components/layout/SessionWrapUpDialog.svelte';
	import KeyboardShortcutsProvider from '#lib/components/layout/KeyboardShortcutsProvider.svelte';
	import CommandPalette from '#lib/components/layout/CommandPalette.svelte';
	import ShortcutsCheatsheetDialog from '#lib/components/layout/ShortcutsCheatsheetDialog.svelte';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();
</script>

<Sidebar.Provider open={data.sidebarOpen}>
	<KeyboardShortcutsProvider />
	<AppSidebar user={data.user} dueRoutinesCount={data.dueRoutinesCount} />
	<Sidebar.Inset class="min-w-0">
		<TopHeader activeSessions={data.activeSessions} />
		<div class="mx-auto w-full max-w-[1360px] flex-1 px-4 py-6 md:px-8 md:py-7">
			{@render children()}
		</div>
	</Sidebar.Inset>
</Sidebar.Provider>

<CommandPalette activities={data.quickJumpActivities} routines={data.quickJumpRoutines} />
<ShortcutsCheatsheetDialog />
<PomodoroOverlay />
<RoutineTimerDialog />
<StartSessionDialog />
<FocusConflictDialog />
<SessionWrapUpDialog />
