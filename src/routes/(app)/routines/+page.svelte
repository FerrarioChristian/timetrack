<script lang="ts">
	import { enhance } from '$app/forms';
	import { replaceState } from '$app/navigation';
	import Plus from '@lucide/svelte/icons/plus';
	import CheckCircle2 from '@lucide/svelte/icons/check-circle-2';
	import { toast } from 'svelte-sonner';
	import * as Tabs from '#lib/components/ui/tabs/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import * as AlertDialog from '#lib/components/ui/alert-dialog/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import RoutineSessionGroup from '#lib/components/routines/RoutineSessionGroup.svelte';
	import RoutineTable from '#lib/components/routines/RoutineTable.svelte';
	import RoutineFormDialog from '#lib/components/routines/RoutineFormDialog.svelte';
	import RoutineTimerDialog from '#lib/components/routines/RoutineTimerDialog.svelte';
	import SessionRunnerDialog from '#lib/components/routines/SessionRunnerDialog.svelte';
	import ConsistencyHeatmap from '#lib/components/routines/ConsistencyHeatmap.svelte';
	import RoutineSessionChart from '#lib/components/routines/RoutineSessionChart.svelte';
	import { formatDuration } from '#lib/utils/duration.js';
	import type { RoutineSessionSummary, RoutineView } from '#lib/server/services/routine.service.js';
	import * as m from '#lib/paraglide/messages.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let activeTab = $derived(data.initialTab);
	let selectedGroup = $state<string>('all');
	let formOpen = $state(false);
	let editingRoutine = $state<RoutineView | null>(null);
	let deletingRoutine = $state<RoutineView | null>(null);
	let timerRoutine = $state<RoutineView | null>(null);
	let timerOpen = $state(false);
	let runnerSession = $state<RoutineSessionSummary | null>(null);
	let runnerOpen = $state(false);

	function handleTabChange(val: string) {
		activeTab = val;
		try {
			const url = new URL(window.location.href);
			url.searchParams.set('tab', val);
			replaceState(url, {});
		} catch {
			// Ignore during SSR
		}
	}

	let dueSessionGroups = $derived(
		data.sessionSummaries.filter((s) => {
			if (s.dueTasks === 0) return false;
			if (selectedGroup !== 'all' && s.sessionGroup !== selectedGroup) return false;
			return true;
		})
	);
</script>

<svelte:head>
	<title>{m.routines_title()} · {m.app_name()}</title>
</svelte:head>

<div class="space-y-6">
	<div class="flex flex-wrap items-center justify-between gap-3">
		<div>
			<h1 class="text-2xl font-semibold tracking-tight">{m.routines_title()}</h1>
			<p class="text-sm text-muted-foreground">{m.routines_subtitle()}</p>
		</div>
		<Button
			onclick={() => {
				editingRoutine = null;
				formOpen = true;
			}}
		>
			<Plus class="size-4" />
			{m.routines_new()}
		</Button>
	</div>

	<Tabs.Root value={activeTab} onValueChange={handleTabChange}>
		<Tabs.List>
			<Tabs.Trigger value="today">{m.routines_tab_today()}</Tabs.Trigger>
			<Tabs.Trigger value="all">
				{m.routines_tab_all()} ({data.routines.length})
			</Tabs.Trigger>
			<Tabs.Trigger value="stats">{m.routines_tab_stats()}</Tabs.Trigger>
		</Tabs.List>

		<Tabs.Content value="today" class="mt-5 space-y-5">
			<div class="grid grid-cols-2 gap-4 lg:grid-cols-4">
				<Card.Root>
					<Card.Header class="pb-2">
						<Card.Title class="text-sm font-medium text-muted-foreground">
							{m.routines_kpi_due()}
						</Card.Title>
					</Card.Header>
					<Card.Content>
						<p class="font-mono text-2xl font-semibold tabular-nums">
							{data.stats.dueTodayCount}
						</p>
						{#if data.stats.overdueCount > 0}
							<p class="mt-1 text-sm text-amber-600 dark:text-amber-400">
								{m.dashboard_kpi_routines_overdue({ count: String(data.stats.overdueCount) })}
							</p>
						{/if}
					</Card.Content>
				</Card.Root>

				<Card.Root>
					<Card.Header class="pb-2">
						<Card.Title class="text-sm font-medium text-muted-foreground">
							{m.routines_kpi_estimated()}
						</Card.Title>
					</Card.Header>
					<Card.Content>
						<p class="font-mono text-2xl font-semibold tabular-nums">
							{data.stats.totalEstimatedMinutesDue}m
						</p>
					</Card.Content>
				</Card.Root>

				<Card.Root>
					<Card.Header class="pb-2">
						<Card.Title class="text-sm font-medium text-muted-foreground">
							{m.routines_kpi_completed_today()}
						</Card.Title>
					</Card.Header>
					<Card.Content>
						<p class="font-mono text-2xl font-semibold tabular-nums">
							{data.stats.completedTodayCount}
						</p>
						<p class="mt-1 text-sm text-muted-foreground">
							{data.stats.completedThisWeekCount} this week
						</p>
					</Card.Content>
				</Card.Root>

				<Card.Root>
					<Card.Header class="pb-2">
						<Card.Title class="text-sm font-medium text-muted-foreground">
							{m.routines_kpi_on_time()}
						</Card.Title>
					</Card.Header>
					<Card.Content>
						<p
							class="font-mono text-2xl font-semibold text-emerald-600 tabular-nums dark:text-emerald-400"
						>
							{data.stats.onTimeRatePercent}%
						</p>
					</Card.Content>
				</Card.Root>
			</div>

			{#if data.existingGroups.length > 1}
				<div class="flex flex-wrap items-center gap-1.5">
					<Button
						size="sm"
						variant={selectedGroup === 'all' ? 'default' : 'outline'}
						onclick={() => (selectedGroup = 'all')}
					>
						{m.common_all()}
					</Button>
					{#each data.existingGroups as grp (grp)}
						<Button
							size="sm"
							variant={selectedGroup === grp ? 'default' : 'outline'}
							onclick={() => (selectedGroup = grp)}
						>
							{grp}
						</Button>
					{/each}
				</div>
			{/if}

			{#if dueSessionGroups.length === 0}
				<Card.Root class="border-dashed">
					<Card.Content class="flex flex-col items-center justify-center gap-2 py-14 text-center">
						<CheckCircle2 class="size-8 text-emerald-500" />
						<p class="text-sm font-medium">{m.routines_empty_today()}</p>
					</Card.Content>
				</Card.Root>
			{:else}
				<div class="space-y-4">
					{#each dueSessionGroups as summary (summary.sessionGroup)}
						<RoutineSessionGroup
							{summary}
							onStartSession={(s) => {
								runnerSession = s;
								runnerOpen = true;
							}}
							onOpenTimer={(r) => {
								timerRoutine = r;
								timerOpen = true;
							}}
							onEdit={(r) => {
								editingRoutine = r;
								formOpen = true;
							}}
						/>
					{/each}
				</div>
			{/if}
		</Tabs.Content>

		<Tabs.Content value="all" class="mt-5">
			<RoutineTable
				routines={data.routines}
				onOpenTimer={(r) => {
					timerRoutine = r;
					timerOpen = true;
				}}
				onEdit={(r) => {
					editingRoutine = r;
					formOpen = true;
				}}
				onDelete={(r) => (deletingRoutine = r)}
			/>
		</Tabs.Content>

		<Tabs.Content value="stats" class="mt-5 space-y-5">
			<div class="grid grid-cols-2 gap-4 lg:grid-cols-4">
				<Card.Root>
					<Card.Header class="pb-2">
						<Card.Title class="text-sm font-medium text-muted-foreground">
							{m.routines_kpi_on_time()}
						</Card.Title>
					</Card.Header>
					<Card.Content>
						<p
							class="font-mono text-2xl font-semibold text-emerald-600 tabular-nums dark:text-emerald-400"
						>
							{data.stats.onTimeRatePercent}%
						</p>
					</Card.Content>
				</Card.Root>

				<Card.Root>
					<Card.Header class="pb-2">
						<Card.Title class="text-sm font-medium text-muted-foreground">
							{m.routines_kpi_completed_month()}
						</Card.Title>
					</Card.Header>
					<Card.Content>
						<p class="font-mono text-2xl font-semibold tabular-nums">
							{data.stats.completedThisMonthCount}
						</p>
					</Card.Content>
				</Card.Root>

				<Card.Root>
					<Card.Header class="pb-2">
						<Card.Title class="text-sm font-medium text-muted-foreground">
							{m.routines_kpi_actual_week()}
						</Card.Title>
					</Card.Header>
					<Card.Content>
						<p class="font-mono text-2xl font-semibold tabular-nums">
							{formatDuration(data.stats.totalActualSecondsThisWeek)}
						</p>
					</Card.Content>
				</Card.Root>

				<Card.Root>
					<Card.Header class="pb-2">
						<Card.Title class="text-sm font-medium text-muted-foreground">
							{m.routines_kpi_avg_duration()}
						</Card.Title>
					</Card.Header>
					<Card.Content>
						<p class="font-mono text-2xl font-semibold tabular-nums">
							{data.stats.averageDurationMinutes !== null
								? `${data.stats.averageDurationMinutes}m`
								: '—'}
						</p>
					</Card.Content>
				</Card.Root>
			</div>

			<ConsistencyHeatmap
				rawCompletions={data.heatmapRawCompletions}
				routines={data.routines.map((r) => ({
					id: r.id,
					name: r.name,
					sessionGroup: r.sessionGroup
				}))}
				todayStr={data.todayStr}
			/>

			<Card.Root>
				<Card.Header class="pb-2">
					<Card.Title class="text-base font-medium">
						Completions by Session Group (This Week)
					</Card.Title>
				</Card.Header>
				<Card.Content>
					<RoutineSessionChart data={data.stats.completionsPerGroupWeek} />
				</Card.Content>
			</Card.Root>
		</Tabs.Content>
	</Tabs.Root>
</div>

<RoutineFormDialog
	bind:open={formOpen}
	existingGroups={data.existingGroups}
	activities={data.activities}
	editing={editingRoutine}
	onClose={() => {
		formOpen = false;
		editingRoutine = null;
	}}
/>

<RoutineTimerDialog
	bind:open={timerOpen}
	routine={timerRoutine}
	onClose={() => {
		timerOpen = false;
		timerRoutine = null;
	}}
/>

<SessionRunnerDialog
	bind:open={runnerOpen}
	session={runnerSession}
	onClose={() => {
		runnerOpen = false;
		runnerSession = null;
	}}
/>

<AlertDialog.Root
	open={deletingRoutine !== null}
	onOpenChange={(v) => {
		if (!v) deletingRoutine = null;
	}}
>
	<AlertDialog.Content>
		<AlertDialog.Header>
			<AlertDialog.Title>{m.routines_delete_confirm_title()}</AlertDialog.Title>
			<AlertDialog.Description>{m.routines_delete_confirm_desc()}</AlertDialog.Description>
		</AlertDialog.Header>
		<AlertDialog.Footer>
			<AlertDialog.Cancel>{m.common_cancel()}</AlertDialog.Cancel>
			<form
				method="POST"
				action="?/delete"
				use:enhance={() => {
					return async ({ result, update }) => {
						deletingRoutine = null;
						if (result.type === 'success') toast.success('Routine deleted');
						await update();
					};
				}}
			>
				<input type="hidden" name="id" value={deletingRoutine?.id ?? ''} />
				<AlertDialog.Action type="submit" class="bg-destructive text-white hover:bg-destructive/90">
					{m.common_delete()}
				</AlertDialog.Action>
			</form>
		</AlertDialog.Footer>
	</AlertDialog.Content>
</AlertDialog.Root>
