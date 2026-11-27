<script lang="ts">
	import * as Sidebar from '#lib/components/ui/sidebar/index.js';
	import AppSidebar from '#lib/components/layout/AppSidebar.svelte';
	import TopHeader from '#lib/components/layout/TopHeader.svelte';
	import PomodoroOverlay from '#lib/components/layout/PomodoroOverlay.svelte';
	import RoutineTimerDialog from '#lib/components/routines/RoutineTimerDialog.svelte';
	import FocusConflictDialog from '#lib/components/layout/FocusConflictDialog.svelte';
	import StartSessionDialog from '#lib/components/layout/StartSessionDialog.svelte';
	import SessionWrapUpDialog from '#lib/components/layout/SessionWrapUpDialog.svelte';
	import { timerFlow } from '#lib/stores/timer-flow.svelte.js';
	import { pomodoro } from '#lib/stores/pomodoro.svelte.js';
	import { routineTimer } from '#lib/stores/routine-timer.svelte.js';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();

	$effect(() => {
		pomodoro.hydrate();
		routineTimer.hydrate(data.user.id);
		timerFlow.syncActiveSessions(data.activeSessions);
	});
</script>

<Sidebar.Provider open={data.sidebarOpen}>
	<AppSidebar user={data.user} dueRoutinesCount={data.dueRoutinesCount} />
	<Sidebar.Inset class="min-w-0">
		<TopHeader activeSessions={data.activeSessions} />
		<div class="mx-auto w-full max-w-[1360px] flex-1 px-4 py-6 md:px-8 md:py-7">
			{@render children()}
		</div>
	</Sidebar.Inset>
</Sidebar.Provider>

<PomodoroOverlay />
<RoutineTimerDialog />
<StartSessionDialog />
<FocusConflictDialog />
<SessionWrapUpDialog />
