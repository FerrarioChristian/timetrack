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
	import RoutineRow from '#lib/components/routines/RoutineRow.svelte';
	import RoutineTable from '#lib/components/routines/RoutineTable.svelte';
	import RoutineFormDialog from '#lib/components/routines/RoutineFormDialog.svelte';
	import RoutineGroupDialog from '#lib/components/routines/RoutineGroupDialog.svelte';
	import RoutineGroupsManagerDialog from '#lib/components/routines/RoutineGroupsManagerDialog.svelte';
	import RoutineTimerDialog from '#lib/components/routines/RoutineTimerDialog.svelte';
	import SessionRunnerDialog from '#lib/components/routines/SessionRunnerDialog.svelte';
	import ConsistencyHeatmap from '#lib/components/routines/ConsistencyHeatmap.svelte';
	import RoutineSessionChart from '#lib/components/routines/RoutineSessionChart.svelte';
	import Combobox, { type ComboboxOption } from '#lib/components/shared/Combobox.svelte';
	import { getCategoryColor } from '#lib/utils/colors.js';
	import { formatDuration } from '#lib/utils/duration.js';
	import { FOCUS_LEVELS, FOCUS_LEVEL_META, type FocusLevel } from '#lib/utils/focus.js';
	import { postJson, toastWithUndo } from '#lib/utils/toast.js';
	import type { RoutineGroupView } from '#lib/server/services/routine-group.service.js';
	import type { RoutineSessionSummary, RoutineView } from '#lib/server/services/routine.service.js';
	import * as m from '#lib/paraglide/messages.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let activeTab = $derived(data.initialTab);
	let selectedGroupId = $state<string>('all');
	let selectedFocus = $state<'all' | FocusLevel>('all');
	let selectedTagId = $state<string>('all');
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

	let groupFilterOptions = $derived<ComboboxOption[]>([
		{ value: 'all', label: 'All groups' },
		{ value: '__standalone__', label: 'Standalone (no group)' },
		...data.groups.map((g) => ({
			value: g.id,
			label: g.name,
			dotClass: g.categoryName ? getCategoryColor(g.categoryColor).dotClass : undefined,
			keywords: g.categoryName ? [g.categoryName] : undefined
		}))
	]);

	let tagFilterOptions = $derived<ComboboxOption[]>([
		{ value: 'all', label: 'All tags' },
		...data.tags.map((t) => ({
			value: t.id,
			label: `#${t.name}`,
			dotClass: getCategoryColor(t.color).dotClass,
			keywords: [t.name]
		}))
	]);

	let dueSessionGroups = $derived.by(() => {
		if (selectedGroupId === '__standalone__') return [];
		const matches = (r: RoutineView) => {
			if (selectedFocus !== 'all' && r.focusLevel !== selectedFocus) return false;
			if (selectedTagId !== 'all' && !r.tags.some((t) => t.id === selectedTagId)) return false;
			return true;
		};
		return data.sessionSummaries
			.filter((s) => selectedGroupId === 'all' || s.groupId === selectedGroupId)
			.map((s) => {
				if (selectedFocus === 'all' && selectedTagId === 'all') return s;
				const filteredDue = s.dueRoutines.filter(matches);
				const filteredUpcoming = s.upcomingSoonRoutines.filter(matches);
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

	let filteredStandaloneDue = $derived.by(() => {
		if (selectedGroupId !== 'all' && selectedGroupId !== '__standalone__') return [];
		return data.standaloneDueRoutines.filter((r) => {
			if (selectedFocus !== 'all' && r.focusLevel !== selectedFocus) return false;
			if (selectedTagId !== 'all' && !r.tags.some((t) => t.id === selectedTagId)) return false;
			return true;
		});
	});

	let filteredStandaloneUpcoming = $derived.by(() => {
		if (selectedGroupId !== 'all' && selectedGroupId !== '__standalone__') return [];
		return data.standaloneUpcomingSoonRoutines.filter((r) => {
			if (selectedFocus !== 'all' && r.focusLevel !== selectedFocus) return false;
			if (selectedTagId !== 'all' && !r.tags.some((t) => t.id === selectedTagId)) return false;
			return true;
		});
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

		<Tabs.Content value="today" class="mt-5 space-y-6">
			<div class="grid grid-cols-2 gap-6 border-y py-4 lg:grid-cols-4">
				<div>
					<p class="text-xs font-medium text-muted-foreground">{m.routines_kpi_due()}</p>
					<p class="mt-1 font-mono text-2xl font-semibold tabular-nums">
						{data.stats.dueTodayCount}
					</p>
					{#if data.stats.overdueCount > 0}
						<p class="mt-0.5 text-xs text-amber-600 dark:text-amber-400">
							{m.dashboard_kpi_routines_overdue({ count: String(data.stats.overdueCount) })}
						</p>
					{/if}
				</div>

				<div>
					<p class="text-xs font-medium text-muted-foreground">{m.routines_kpi_estimated()}</p>
					<p class="mt-1 font-mono text-2xl font-semibold tabular-nums">
						{data.stats.totalEstimatedMinutesDue}m
					</p>
				</div>

				<div>
					<p class="text-xs font-medium text-muted-foreground">
						{m.routines_kpi_completed_today()}
					</p>
					<p class="mt-1 font-mono text-2xl font-semibold tabular-nums">
						{data.stats.completedTodayCount}
					</p>
					<p class="mt-0.5 text-xs text-muted-foreground">
						{data.stats.completedThisWeekCount} this week
					</p>
				</div>

				<div>
					<p class="text-xs font-medium text-muted-foreground">{m.routines_kpi_on_time()}</p>
					<p
						class="mt-1 font-mono text-2xl font-semibold text-emerald-600 tabular-nums dark:text-emerald-400"
					>
						{data.stats.onTimeRatePercent}%
					</p>
				</div>
			</div>

			<div class="flex flex-wrap items-center justify-between gap-3">
				<div class="flex flex-wrap items-center gap-2">
					{#if data.groups.length > 0}
						<Combobox
							bind:value={selectedGroupId}
							options={groupFilterOptions}
							placeholder="All groups"
							searchPlaceholder="Search groups..."
							class="min-w-44"
							ariaLabel="Filter by routine group"
						/>
					{/if}
					{#if data.tags.length > 0}
						<Combobox
							bind:value={selectedTagId}
							options={tagFilterOptions}
							placeholder="All tags"
							searchPlaceholder="Search tags..."
							class="min-w-40"
							ariaLabel="Filter by tag"
						/>
					{/if}
				</div>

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

			{#if dueSessionGroups.length === 0 && filteredStandaloneDue.length === 0}
				<div
					class="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed py-14 text-center"
				>
					<CheckCircle2 class="size-8 text-emerald-500" />
					<p class="text-sm font-medium">{m.routines_empty_today()}</p>
				</div>
			{:else}
				<div class="space-y-6">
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

					{#if filteredStandaloneDue.length > 0}
						<section class="space-y-3">
							<div class="flex items-center gap-2">
								<h3 class="text-sm font-semibold tracking-tight">Standalone Routines</h3>
								<Badge variant="secondary" class="font-mono tabular-nums">
									{filteredStandaloneDue.length} due
								</Badge>
							</div>
							<div class="divide-y border-t">
								{#each filteredStandaloneDue as routine (routine.id)}
									<RoutineRow
										{routine}
										showCategoryBadge={true}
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
								{/each}
							</div>
						</section>
					{/if}
				</div>
			{/if}

			{#if filteredStandaloneUpcoming.length > 0}
				<section class="space-y-2.5 border-t pt-5">
					<h3 class="text-xs font-medium text-muted-foreground">
						Standalone — {m.routines_upcoming_soon()} ({filteredStandaloneUpcoming.length})
					</h3>
					<div class="space-y-2">
						{#each filteredStandaloneUpcoming as up (up.id)}
							<div
								class="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-muted/20 px-3 py-2"
							>
								<div class="flex min-w-0 items-center gap-2">
									<span
										class="size-2 shrink-0 rounded-full {FOCUS_LEVEL_META[up.focusLevel].dotClass}"
									></span>
									<a href="/routines/{up.id}" class="truncate text-sm font-medium hover:underline">
										{up.name}
									</a>
									<Badge variant="outline" class="font-normal text-muted-foreground">
										{up.daysUntilDue === 1
											? 'Tomorrow'
											: m.routines_status_upcoming({ days: String(up.daysUntilDue) })}
									</Badge>
									<span class="font-mono text-xs text-muted-foreground tabular-nums">
										~{up.estimatedMinutes}m
									</span>
								</div>
								<form
									method="POST"
									action="?/pullToToday"
									use:enhance={() => {
										const upId = up.id;
										const upName = up.name;
										return async ({ result, update }) => {
											if (result.type === 'success') {
												toastWithUndo(
													`Pulled "${upName}" to today`,
													() => postJson(`/api/routines/${upId}/clear-schedule`),
													{ undoSuccessMessage: `Restored "${upName}" schedule` }
												);
											}
											await update();
										};
									}}
								>
									<input type="hidden" name="id" value={up.id} />
									<Button type="submit" variant="outline" size="xs">
										<CalendarPlus class="size-3.5" />
										{m.routines_pull_today()}
									</Button>
								</form>
							</div>
						{/each}
					</div>
				</section>
			{/if}

			{#if data.postponedRoutines.length > 0}
				<section class="space-y-3 border-t pt-5">
					<h3 class="text-sm font-medium text-muted-foreground">
						{m.routines_postponed()} ({data.postponedRoutines.length})
					</h3>
					<div class="divide-y rounded-2xl border px-4">
						{#each data.postponedRoutines as pr (pr.id)}
							<div class="flex flex-wrap items-center justify-between gap-2 py-2.5">
								<div class="flex items-center gap-2">
									<a href="/routines/{pr.id}" class="text-sm font-medium hover:underline">
										{pr.name}
									</a>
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
										const prId = pr.id;
										const prName = pr.name;
										return async ({ result, update }) => {
											if (result.type === 'success') {
												toastWithUndo(
													`Brought "${prName}" back to today`,
													() => postJson(`/api/routines/${prId}/clear-schedule`),
													{ undoSuccessMessage: `Restored "${prName}" schedule` }
												);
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
					</div>
				</section>
			{/if}
		</Tabs.Content>

		<Tabs.Content value="all" class="mt-5">
			<RoutineTable
				routines={data.routines}
				groups={data.groups}
				tags={data.tags}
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
	categories={data.categories}
	activities={data.activities}
	tags={data.tags}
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
