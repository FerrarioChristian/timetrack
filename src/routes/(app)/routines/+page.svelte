<script lang="ts">
	import { enhance } from '$app/forms';
	import { replaceState } from '$app/navigation';
	import Plus from '@lucide/svelte/icons/plus';
	import Layers from '@lucide/svelte/icons/layers';
	import CheckCircle2 from '@lucide/svelte/icons/check-circle-2';
	import CalendarPlus from '@lucide/svelte/icons/calendar-plus';
	import { toast } from 'svelte-sonner';
	import * as Tabs from '#lib/components/ui/tabs/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import * as AlertDialog from '#lib/components/ui/alert-dialog/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import RoutineSessionGroup from '#lib/components/routines/RoutineSessionGroup.svelte';
	import RoutineTable from '#lib/components/routines/RoutineTable.svelte';
	import RoutineFormDialog from '#lib/components/routines/RoutineFormDialog.svelte';
	import RoutineGroupDialog from '#lib/components/routines/RoutineGroupDialog.svelte';
	import RoutineGroupsManagerDialog from '#lib/components/routines/RoutineGroupsManagerDialog.svelte';
	import RoutineTimerDialog from '#lib/components/routines/RoutineTimerDialog.svelte';
	import SessionRunnerDialog from '#lib/components/routines/SessionRunnerDialog.svelte';
	import ConsistencyHeatmap from '#lib/components/routines/ConsistencyHeatmap.svelte';
	import RoutineSessionChart from '#lib/components/routines/RoutineSessionChart.svelte';
	import { formatDuration } from '#lib/utils/duration.js';
	import { FOCUS_LEVELS, FOCUS_LEVEL_META, type FocusLevel } from '#lib/utils/focus.js';
	import type { RoutineGroupView } from '#lib/server/services/routine-group.service.js';
	import type { RoutineSessionSummary, RoutineView } from '#lib/server/services/routine.service.js';
	import * as m from '#lib/paraglide/messages.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let activeTab = $derived(data.initialTab);
	let selectedGroupId = $state<string>('all');
	let selectedFocus = $state<'all' | FocusLevel>('all');
	let formOpen = $state(false);
	let editingRoutine = $state<RoutineView | null>(null);
	let deletingRoutine = $state<RoutineView | null>(null);
	let groupsManagerOpen = $state(false);
	let groupDialogOpen = $state(false);
	let editingGroup = $state<RoutineGroupView | null>(null);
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

	function openEditGroupById(groupId: string) {
		const found = data.groups.find((g) => g.id === groupId) ?? null;
		if (!found) return;
		editingGroup = found;
		groupDialogOpen = true;
	}

	let dueSessionGroups = $derived.by(() => {
		return data.sessionSummaries
			.filter((s) => selectedGroupId === 'all' || s.groupId === selectedGroupId)
			.map((s) => {
				if (selectedFocus === 'all') return s;
				const filteredDue = s.dueRoutines.filter((r) => r.focusLevel === selectedFocus);
				const filteredUpcoming = s.upcomingSoonRoutines.filter(
					(r) => r.focusLevel === selectedFocus
				);
				return {
					...s,
					dueTasks: filteredDue.length,
					totalEstimatedMinutesDue: filteredDue.reduce((acc, r) => acc + r.estimatedMinutes, 0),
					dueRoutines: filteredDue,
					upcomingSoonRoutines: filteredUpcoming
				};
			})
			.filter((s) => s.dueTasks > 0);
	});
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
		<div class="flex flex-wrap items-center gap-2">
			<Button variant="outline" onclick={() => (groupsManagerOpen = true)}>
				<Layers class="size-4" />
				{m.routines_manage_groups()}
			</Button>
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

			<div class="flex flex-wrap items-center justify-between gap-3">
				{#if data.groups.length > 1}
					<div class="flex flex-wrap items-center gap-1.5">
						<Button
							size="sm"
							variant={selectedGroupId === 'all' ? 'default' : 'outline'}
							onclick={() => (selectedGroupId = 'all')}
						>
							{m.common_all()}
						</Button>
						{#each data.groups as grp (grp.id)}
							<Button
								size="sm"
								variant={selectedGroupId === grp.id ? 'default' : 'outline'}
								onclick={() => (selectedGroupId = grp.id)}
							>
								{grp.name}
							</Button>
						{/each}
					</div>
				{/if}

				<div class="flex flex-wrap items-center gap-1.5">
					<Button
						size="sm"
						variant={selectedFocus === 'all' ? 'secondary' : 'outline'}
						onclick={() => (selectedFocus = 'all')}
					>
						All focus
					</Button>
					{#each FOCUS_LEVELS as lvl (lvl)}
						<Button
							size="sm"
							variant={selectedFocus === lvl ? 'secondary' : 'outline'}
							onclick={() => (selectedFocus = lvl)}
							class="gap-1.5"
						>
							<span class="size-2 rounded-full {FOCUS_LEVEL_META[lvl].dotClass}"></span>
							{FOCUS_LEVEL_META[lvl].label}
						</Button>
					{/each}
				</div>
			</div>

			{#if dueSessionGroups.length === 0}
				<Card.Root class="border-dashed">
					<Card.Content class="flex flex-col items-center justify-center gap-2 py-14 text-center">
						<CheckCircle2 class="size-8 text-emerald-500" />
						<p class="text-sm font-medium">{m.routines_empty_today()}</p>
					</Card.Content>
				</Card.Root>
			{:else}
				<div class="space-y-4">
					{#each dueSessionGroups as summary (summary.groupId)}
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
							onDelete={(r) => (deletingRoutine = r)}
							onEditGroup={openEditGroupById}
						/>
					{/each}
				</div>
			{/if}

			{#if data.postponedRoutines.length > 0}
				<Card.Root size="sm">
					<Card.Header class="pb-2">
						<Card.Title class="text-sm font-medium text-muted-foreground">
							{m.routines_postponed()} ({data.postponedRoutines.length})
						</Card.Title>
					</Card.Header>
					<Card.Content class="space-y-2">
						{#each data.postponedRoutines as pr (pr.id)}
							<div
								class="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-muted/20 px-3 py-2"
							>
								<div class="flex items-center gap-2">
									<span class="text-sm font-medium">{pr.name}</span>
									<Badge variant="outline" class="font-normal text-muted-foreground">
										{pr.sessionGroup}
									</Badge>
									<span class="font-mono text-xs text-muted-foreground">
										Until {pr.nextDueDate}
									</span>
								</div>
								<form
									method="POST"
									action="?/pullToToday"
									use:enhance={() => {
										return async ({ result, update }) => {
											if (result.type === 'success') {
												toast.success(`Brought "${pr.name}" back to today`);
											}
											await update();
										};
									}}
								>
									<input type="hidden" name="id" value={pr.id} />
									<Button type="submit" variant="outline" size="xs">
										<CalendarPlus class="size-3.5" />
										{m.routines_pull_today()}
									</Button>
								</form>
							</div>
						{/each}
					</Card.Content>
				</Card.Root>
			{/if}
		</Tabs.Content>

		<Tabs.Content value="all" class="mt-5">
			<RoutineTable
				routines={data.routines}
				groups={data.groups}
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
						Completions by Routine Group (This Week)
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
	groups={data.groups}
	activities={data.activities}
	editing={editingRoutine}
	onClose={() => {
		formOpen = false;
		editingRoutine = null;
	}}
/>

<RoutineGroupsManagerDialog
	bind:open={groupsManagerOpen}
	groups={data.groups}
	onCreateGroup={() => {
		editingGroup = null;
		groupDialogOpen = true;
	}}
	onEditGroup={(grp) => {
		editingGroup = grp;
		groupDialogOpen = true;
	}}
/>

<RoutineGroupDialog
	bind:open={groupDialogOpen}
	categories={data.categories}
	editing={editingGroup}
	onClose={() => {
		groupDialogOpen = false;
		editingGroup = null;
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
				<AlertDialog.Action type="submit" variant="destructive">
					{m.common_delete()}
				</AlertDialog.Action>
			</form>
		</AlertDialog.Footer>
	</AlertDialog.Content>
</AlertDialog.Root>
