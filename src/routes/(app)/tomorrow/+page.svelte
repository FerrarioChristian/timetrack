<script lang="ts">
	import { enhance } from '$app/forms';
	import { invalidateAll } from '$app/navigation';
	import Plus from '@lucide/svelte/icons/plus';
	import Briefcase from '@lucide/svelte/icons/briefcase';
	import CalendarClock from '@lucide/svelte/icons/calendar-clock';
	import CalendarPlus from '@lucide/svelte/icons/calendar-plus';
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import FastForward from '@lucide/svelte/icons/fast-forward';
	import Layers from '@lucide/svelte/icons/layers';
	import ListTodo from '@lucide/svelte/icons/list-todo';
	import Search from '@lucide/svelte/icons/search';
	import Sparkles from '@lucide/svelte/icons/sparkles';
	import AlertCircle from '@lucide/svelte/icons/alert-circle';
	import { toast } from 'svelte-sonner';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import * as Select from '#lib/components/ui/select/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import Combobox, { type ComboboxOption } from '#lib/components/shared/Combobox.svelte';
	import DatePicker from '#lib/components/shared/DatePicker.svelte';
	import TimePicker from '#lib/components/shared/TimePicker.svelte';
	import PlanningBudgetStrip from '#lib/components/tomorrow/PlanningBudgetStrip.svelte';
	import TomorrowPlanRow from '#lib/components/tomorrow/TomorrowPlanRow.svelte';
	import QuickAddTomorrowDialog, {
		type QuickAddMode
	} from '#lib/components/tomorrow/QuickAddTomorrowDialog.svelte';
	import ScheduleSettingsDialog from '#lib/components/sleep/ScheduleSettingsDialog.svelte';
	import { getCategoryColor } from '#lib/utils/colors.js';
	import { addDays } from '#lib/utils/date.js';
	import {
		FOCUS_LEVELS,
		FOCUS_LEVEL_META,
		getFocusMeta,
		type FocusLevel
	} from '#lib/utils/focus.js';
	import { formatDuration } from '#lib/utils/duration.js';
	import { postJson, toastWithUndo } from '#lib/utils/toast.js';
	import type {
		TomorrowPlanItem,
		TomorrowUnfinishedTodayItem
	} from '#lib/server/services/tomorrow.service.js';
	import type { ActivityTodoView } from '#lib/server/services/todo.service.js';
	import * as m from '#lib/paraglide/messages.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	// Main list filters
	let searchQuery = $state('');
	let selectedCategoryId = $state('all');
	let selectedType = $state<'all' | 'WORK' | 'ROUTINE' | 'EVENT'>('all');
	let selectedFocusLevels = $state<FocusLevel[]>([]);
	let selectedGroupFilterId = $state<string | null>(null);

	// Backlog sidebar filter
	let backlogSearch = $state('');
	let backlogActivityId = $state('all');

	// Dialog states
	let quickAddOpen = $state(false);
	let quickAddMode = $state<QuickAddMode>('TODO');
	let scheduleDialogOpen = $state(false);

	let changeTimeTarget = $state<TomorrowPlanItem | null>(null);
	let changeTimeValue = $state('');

	let editEstimateTarget = $state<TomorrowPlanItem | null>(null);
	let editEstimateMinutes = $state(30);

	let postponeTarget = $state<TomorrowPlanItem | null>(null);
	let postponeDateValue = $state('');

	// Hidden progressive forms
	let postponeRoutineForm: HTMLFormElement | undefined = $state();
	let postponeRoutineId = $state('');
	let postponeRoutineTitle = $state('');
	let postponeRoutineUntilDate = $state('');

	let skipRoutineForm: HTMLFormElement | undefined = $state();
	let skipRoutineId = $state('');
	let skipRoutineTitle = $state('');
	let skipRoutineTargetDate = $state('');

	let pullRoutineForm: HTMLFormElement | undefined = $state();
	let pullRoutineId = $state('');
	let pullRoutineTitle = $state('');

	let deletePlanForm: HTMLFormElement | undefined = $state();
	let deletePlanId = $state('');
	let deletePlanTitle = $state('');

	let formattedTomorrow = $derived(
		new Intl.DateTimeFormat('en-US', {
			weekday: 'long',
			month: 'long',
			day: 'numeric'
		}).format(new Date(`${data.tomorrow.tomorrowStr}T12:00:00Z`))
	);

	let categoryFilterOptions = $derived<ComboboxOption[]>([
		{ value: 'all', label: 'All categories' },
		...data.tomorrow.categories.map((c) => ({
			value: c.id,
			label: c.name,
			dotClass: getCategoryColor(c.color).dotClass
		}))
	]);

	let backlogActivityOptions = $derived<ComboboxOption[]>([
		{ value: 'all', label: 'All activities' },
		...data.tomorrow.activities.map((a) => ({
			value: a.id,
			label: a.name,
			dotClass: getCategoryColor(a.categoryColor).dotClass
		}))
	]);

	let focusTriggerLabel = $derived.by(() => {
		if (selectedFocusLevels.length === 0 || selectedFocusLevels.length === FOCUS_LEVELS.length) {
			return 'All focus';
		}
		if (selectedFocusLevels.length === 1) {
			return FOCUS_LEVEL_META[selectedFocusLevels[0]].label;
		}
		return `${selectedFocusLevels.length} focus`;
	});

	let typeTriggerLabel = $derived(
		selectedType === 'all'
			? 'All types'
			: selectedType === 'WORK'
				? 'Work & Todos'
				: selectedType === 'ROUTINE'
					? 'Routines'
					: 'Events'
	);

	function matchesFilters(item: TomorrowPlanItem): boolean {
		if (selectedType !== 'all' && item.planCategory !== selectedType) return false;
		if (selectedCategoryId !== 'all' && item.categoryId !== selectedCategoryId) return false;
		if (selectedFocusLevels.length > 0 && !selectedFocusLevels.includes(item.focusLevel)) {
			return false;
		}
		if (selectedGroupFilterId !== null) {
			if (item.kind !== 'ROUTINE' || !item.groups.some((g) => g.id === selectedGroupFilterId)) {
				return false;
			}
		}
		const q = searchQuery.trim().toLowerCase();
		if (q) {
			const hay = [
				item.title,
				item.subtitle ?? '',
				item.categoryName ?? '',
				item.activityName ?? '',
				...item.groups.map((g) => g.name),
				...item.tags.map((t) => t.name)
			]
				.join(' ')
				.toLowerCase();
			if (!hay.includes(q)) return false;
		}
		return true;
	}

	let filteredScheduled = $derived(data.tomorrow.scheduledItems.filter(matchesFilters));
	let filteredFlexible = $derived(data.tomorrow.flexibleItems.filter(matchesFilters));

	// Reorderable flexible subset (Todos & Plan items — routines have fixed recurrence ordering)
	let reorderableFlexible = $derived(
		filteredFlexible.filter((item) => item.kind === 'TODO' || item.kind === 'PLAN')
	);

	let overlapCount = $derived(
		data.tomorrow.scheduledItems.filter((i) => i.overlappingWith.length > 0).length
	);

	let hasActiveFilters = $derived(
		searchQuery.trim() !== '' ||
			selectedCategoryId !== 'all' ||
			selectedType !== 'all' ||
			selectedFocusLevels.length > 0 ||
			selectedGroupFilterId !== null
	);

	function clearFilters() {
		searchQuery = '';
		selectedCategoryId = 'all';
		selectedType = 'all';
		selectedFocusLevels = [];
		selectedGroupFilterId = null;
	}

	let activeGroupFilterName = $derived(
		selectedGroupFilterId
			? (data.tomorrow.routineGroups.find((g) => g.groupId === selectedGroupFilterId)?.name ?? null)
			: null
	);

	let filteredBacklog = $derived.by(() => {
		const q = backlogSearch.trim().toLowerCase();
		return data.tomorrow.backlogTodos.filter((t) => {
			if (backlogActivityId !== 'all' && t.activityId !== backlogActivityId) return false;
			if (q) {
				const hay = `${t.title} ${t.activityName} ${t.categoryName ?? ''}`.toLowerCase();
				if (!hay.includes(q)) return false;
			}
			return true;
		});
	});

	function openQuickAdd(mode: QuickAddMode) {
		quickAddMode = mode;
		quickAddOpen = true;
	}

	// Row Actions
	function handleOpenChangeTime(item: TomorrowPlanItem) {
		changeTimeTarget = item;
		changeTimeValue = item.time ?? '';
	}

	async function submitChangeTime() {
		if (!changeTimeTarget) return;
		const target = changeTimeTarget;
		const prevTime = target.time;
		const nextTime = changeTimeValue.trim() || null;

		let ok = false;
		if (target.kind === 'ROUTINE' && target.routineId) {
			ok = await postJson(`/api/routines/${target.routineId}/reschedule-time`, {
				preferredTime: nextTime
			});
		} else if (target.kind === 'TODO' && target.todoId) {
			ok = await postJson(`/api/todos/${target.todoId}/reschedule`, {
				preferredTime: nextTime
			});
		} else if (target.kind === 'PLAN' && target.planItemId) {
			ok = await postJson(`/api/plan-items/${target.planItemId}/reschedule`, {
				startTime: nextTime
			});
		}

		if (ok) {
			changeTimeTarget = null;
			await invalidateAll();
			toastWithUndo(
				nextTime
					? `Scheduled "${target.title}" at ${nextTime}`
					: `Moved "${target.title}" to Anytime`,
				() => {
					if (target.kind === 'ROUTINE' && target.routineId) {
						return postJson(`/api/routines/${target.routineId}/reschedule-time`, {
							preferredTime: prevTime
						});
					}
					if (target.kind === 'TODO' && target.todoId) {
						return postJson(`/api/todos/${target.todoId}/reschedule`, {
							preferredTime: prevTime
						});
					}
					return postJson(`/api/plan-items/${target.planItemId}/reschedule`, {
						startTime: prevTime
					});
				},
				{ undoSuccessMessage: `Restored time for "${target.title}"` }
			);
		} else {
			toast.error('Could not update time');
		}
	}

	function handleOpenEditEstimate(item: TomorrowPlanItem) {
		editEstimateTarget = item;
		editEstimateMinutes = item.estimatedMinutes ?? 30;
	}

	async function submitEditEstimate() {
		if (!editEstimateTarget) return;
		const target = editEstimateTarget;
		const mins = Math.max(1, Math.min(720, Math.round(Number(editEstimateMinutes))));
		if (!Number.isFinite(mins)) return;

		let ok = false;
		if (target.kind === 'ROUTINE' && target.routineId) {
			ok = await postJson(`/api/routines/${target.routineId}/estimate`, {
				estimatedMinutes: Math.min(360, mins)
			});
		} else if (target.kind === 'TODO' && target.todoId) {
			ok = await postJson(`/api/todos/${target.todoId}/reschedule`, {
				estimatedMinutes: mins
			});
		} else if (target.kind === 'PLAN' && target.planItemId) {
			ok = await postJson(`/api/plan-items/${target.planItemId}/reschedule`, {
				plannedMinutes: mins
			});
		}

		if (ok) {
			editEstimateTarget = null;
			await invalidateAll();
			toast(`Updated "${target.title}" to ~${mins}m`);
		} else {
			toast.error('Could not update estimate');
		}
	}

	async function moveItemToDate(item: TomorrowPlanItem, targetDate: string, label: string) {
		if (item.kind === 'ROUTINE' && item.routineId) {
			postponeRoutineId = item.routineId;
			postponeRoutineTitle = item.title;
			postponeRoutineUntilDate = targetDate;
			postponeTarget = null;
			queueMicrotask(() => postponeRoutineForm?.requestSubmit());
			return;
		}
		if (item.kind === 'TODO' && item.todoId) {
			const prevDate = item.plannedDate;
			const ok = await postJson(`/api/todos/${item.todoId}/reschedule`, {
				plannedDate: targetDate
			});
			if (ok) {
				postponeTarget = null;
				await invalidateAll();
				toastWithUndo(
					`Moved "${item.title}" to ${label}`,
					() => postJson(`/api/todos/${item.todoId}/reschedule`, { plannedDate: prevDate }),
					{ undoSuccessMessage: `Restored "${item.title}" to tomorrow` }
				);
			} else {
				toast.error('Could not reschedule todo');
			}
			return;
		}
		if (item.kind === 'PLAN' && item.planItemId) {
			const prevDate = item.plannedDate;
			const ok = await postJson(`/api/plan-items/${item.planItemId}/reschedule`, {
				date: targetDate
			});
			if (ok) {
				postponeTarget = null;
				await invalidateAll();
				toastWithUndo(
					`Moved "${item.title}" to ${label}`,
					() => postJson(`/api/plan-items/${item.planItemId}/reschedule`, { date: prevDate }),
					{ undoSuccessMessage: `Restored "${item.title}" to tomorrow` }
				);
			} else {
				toast.error('Could not reschedule item');
			}
		}
	}

	function handlePostponePlusOne(item: TomorrowPlanItem) {
		const dayAfter = addDays(data.tomorrow.tomorrowStr, 1);
		moveItemToDate(item, dayAfter, dayAfter);
	}

	function handleOpenPostponeDate(item: TomorrowPlanItem) {
		postponeTarget = item;
		postponeDateValue = addDays(data.tomorrow.tomorrowStr, 1);
	}

	async function handleUnplanTodo(item: TomorrowPlanItem) {
		if (!item.todoId) return;
		const ok = await postJson(`/api/todos/${item.todoId}/reschedule`, { plannedDate: null });
		if (ok) {
			await invalidateAll();
			toastWithUndo(
				`Moved "${item.title}" back to backlog`,
				() =>
					postJson(`/api/todos/${item.todoId}/reschedule`, {
						plannedDate: data.tomorrow.tomorrowStr
					}),
				{ undoSuccessMessage: `Restored "${item.title}" to tomorrow` }
			);
		} else {
			toast.error('Could not unplan todo');
		}
	}

	function handleSkipRoutineTomorrow(item: TomorrowPlanItem) {
		if (!item.routineId) return;
		skipRoutineId = item.routineId;
		skipRoutineTitle = item.title;
		skipRoutineTargetDate = data.tomorrow.tomorrowStr;
		queueMicrotask(() => skipRoutineForm?.requestSubmit());
	}

	function handleDeletePlanItem(item: TomorrowPlanItem) {
		if (!item.planItemId) return;
		deletePlanId = item.planItemId;
		deletePlanTitle = item.title;
		queueMicrotask(() => deletePlanForm?.requestSubmit());
	}

	async function reorderFlexible(item: TomorrowPlanItem, direction: -1 | 1) {
		const list = [...reorderableFlexible];
		const idx = list.findIndex((x) => x.id === item.id);
		const swapIdx = idx + direction;
		if (idx < 0 || swapIdx < 0 || swapIdx >= list.length) return;

		const [moved] = list.splice(idx, 1);
		list.splice(swapIdx, 0, moved);

		const payload = list.map((x) => ({
			kind: x.kind as 'TODO' | 'PLAN',
			id: x.kind === 'TODO' ? x.todoId! : x.planItemId!
		}));

		const ok = await postJson('/api/planner/reorder', { items: payload });
		if (ok) {
			await invalidateAll();
		} else {
			toast.error('Could not reorder items');
		}
	}

	// Sidebar Inbox Actions
	async function moveUnfinishedToTomorrow(item: TomorrowUnfinishedTodayItem) {
		if (item.kind === 'TODO') {
			const ok = await postJson(`/api/todos/${item.entityId}/reschedule`, {
				plannedDate: data.tomorrow.tomorrowStr
			});
			if (ok) {
				await invalidateAll();
				toastWithUndo(
					`Moved "${item.title}" to tomorrow`,
					() =>
						postJson(`/api/todos/${item.entityId}/reschedule`, {
							plannedDate: data.tomorrow.todayStr
						}),
					{ undoSuccessMessage: `Restored "${item.title}" to today` }
				);
			}
		} else {
			postponeRoutineId = item.entityId;
			postponeRoutineTitle = item.title;
			postponeRoutineUntilDate = data.tomorrow.tomorrowStr;
			queueMicrotask(() => postponeRoutineForm?.requestSubmit());
		}
	}

	function skipUnfinishedTodayRoutine(item: TomorrowUnfinishedTodayItem) {
		if (item.kind !== 'ROUTINE') return;
		skipRoutineId = item.entityId;
		skipRoutineTitle = item.title;
		skipRoutineTargetDate = data.tomorrow.todayStr;
		queueMicrotask(() => skipRoutineForm?.requestSubmit());
	}

	async function planBacklogTodoForTomorrow(todo: ActivityTodoView) {
		const ok = await postJson(`/api/todos/${todo.id}/reschedule`, {
			plannedDate: data.tomorrow.tomorrowStr
		});
		if (ok) {
			await invalidateAll();
			toastWithUndo(
				`Added "${todo.title}" to tomorrow`,
				() => postJson(`/api/todos/${todo.id}/reschedule`, { plannedDate: null }),
				{ undoSuccessMessage: `Returned "${todo.title}" to backlog` }
			);
		} else {
			toast.error('Could not plan todo');
		}
	}

	function pullUpcomingRoutineToTomorrow(routineId: string, routineName: string) {
		pullRoutineId = routineId;
		pullRoutineTitle = routineName;
		queueMicrotask(() => pullRoutineForm?.requestSubmit());
	}
</script>

<svelte:head>
	<title>{m.nav_tomorrow()} · {m.app_name()}</title>
</svelte:head>

<form
	bind:this={postponeRoutineForm}
	method="POST"
	action="?/postponeRoutine"
	class="hidden"
	use:enhance={() => {
		const id = postponeRoutineId;
		const title = postponeRoutineTitle;
		const until = postponeRoutineUntilDate;
		return async ({ result, update }) => {
			if (result.type === 'success') {
				toastWithUndo(
					`Moved "${title}" to ${until === data.tomorrow.tomorrowStr ? 'tomorrow' : until}`,
					() => postJson(`/api/routines/${id}/clear-schedule`),
					{ undoSuccessMessage: `Restored schedule for "${title}"` }
				);
			}
			await update();
		};
	}}
>
	<input type="hidden" name="id" value={postponeRoutineId} />
	<input type="hidden" name="untilDate" value={postponeRoutineUntilDate} />
</form>

<form
	bind:this={skipRoutineForm}
	method="POST"
	action="?/skipRoutine"
	class="hidden"
	use:enhance={() => {
		const id = skipRoutineId;
		const title = skipRoutineTitle;
		return async ({ result, update }) => {
			if (result.type === 'success') {
				toastWithUndo(`Skipped "${title}"`, () => postJson(`/api/routines/${id}/clear-schedule`), {
					undoSuccessMessage: `Restored "${title}"`
				});
			}
			await update();
		};
	}}
>
	<input type="hidden" name="id" value={skipRoutineId} />
	<input type="hidden" name="targetDate" value={skipRoutineTargetDate} />
</form>

<form
	bind:this={pullRoutineForm}
	method="POST"
	action="?/pullRoutine"
	class="hidden"
	use:enhance={() => {
		const id = pullRoutineId;
		const title = pullRoutineTitle;
		return async ({ result, update }) => {
			if (result.type === 'success') {
				toastWithUndo(
					`Pulled "${title}" into tomorrow`,
					() => postJson(`/api/routines/${id}/clear-schedule`),
					{ undoSuccessMessage: `Restored "${title}" schedule` }
				);
			}
			await update();
		};
	}}
>
	<input type="hidden" name="id" value={pullRoutineId} />
</form>

<form
	bind:this={deletePlanForm}
	method="POST"
	action="?/deletePlanItem"
	class="hidden"
	use:enhance={() => {
		const title = deletePlanTitle;
		return async ({ result, update }) => {
			if (result.type === 'success') toast(`Removed "${title}"`);
			await update();
		};
	}}
>
	<input type="hidden" name="id" value={deletePlanId} />
</form>

<div class="space-y-5">
	<PlanningBudgetStrip
		formattedDate={formattedTomorrow}
		budget={data.tomorrow.budget}
		wakeTime={data.tomorrow.schedule.wakeTime}
		bedTime={data.tomorrow.schedule.bedTime}
		{overlapCount}
		onOpenSchedule={() => (scheduleDialogOpen = true)}
	/>

	<!-- Quick Add + Filter Toolbar -->
	<div class="flex flex-wrap items-center justify-between gap-2.5">
		<div class="flex flex-wrap items-center gap-1.5">
			<Button size="sm" onclick={() => openQuickAdd('TODO')}>
				<Plus class="size-4" />
				Activity Todo
			</Button>
			<Button size="sm" variant="outline" onclick={() => openQuickAdd('WORK_BLOCK')}>
				<Briefcase class="size-3.5" />
				Work Block
			</Button>
			<Button size="sm" variant="outline" onclick={() => openQuickAdd('EVENT')}>
				<CalendarClock class="size-3.5" />
				Event / Reminder
			</Button>
		</div>

		<div class="flex flex-wrap items-center gap-2">
			<div class="relative w-48 sm:w-56">
				<Search
					class="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground"
				/>
				<Input
					bind:value={searchQuery}
					placeholder="Filter tomorrow..."
					class="h-8 pl-8 text-sm"
					aria-label="Filter tomorrow"
				/>
			</div>

			<Select.Root type="single" bind:value={selectedType}>
				<Select.Trigger size="sm" class="min-w-32" aria-label="Filter by type">
					<span data-slot="select-value">{typeTriggerLabel}</span>
				</Select.Trigger>
				<Select.Content>
					<Select.Item value="all" label="All types" />
					<Select.Item value="WORK" label="Work & Todos" />
					<Select.Item value="ROUTINE" label="Routines" />
					<Select.Item value="EVENT" label="Events" />
				</Select.Content>
			</Select.Root>

			{#if data.tomorrow.categories.length > 0}
				<Combobox
					bind:value={selectedCategoryId}
					options={categoryFilterOptions}
					placeholder="All categories"
					searchPlaceholder="Filter category..."
					class="h-8 min-w-36"
					ariaLabel="Filter by category"
				/>
			{/if}

			<Select.Root type="multiple" bind:value={selectedFocusLevels}>
				<Select.Trigger size="sm" class="min-w-32" aria-label="Filter by focus">
					<span data-slot="select-value" class="flex items-center gap-1.5 truncate">
						{#if selectedFocusLevels.length > 0 && selectedFocusLevels.length < FOCUS_LEVELS.length}
							<span class="flex items-center gap-1">
								{#each selectedFocusLevels as lvl (lvl)}
									<span class="size-2 rounded-full {FOCUS_LEVEL_META[lvl].dotClass}"></span>
								{/each}
							</span>
						{/if}
						{focusTriggerLabel}
					</span>
				</Select.Trigger>
				<Select.Content>
					{#each FOCUS_LEVELS as lvl (lvl)}
						<Select.Item value={lvl} label={FOCUS_LEVEL_META[lvl].label}>
							<span class="flex items-center gap-2">
								<span class="size-2 rounded-full {FOCUS_LEVEL_META[lvl].dotClass}"></span>
								{FOCUS_LEVEL_META[lvl].label}
							</span>
						</Select.Item>
					{/each}
				</Select.Content>
			</Select.Root>

			{#if activeGroupFilterName}
				<Badge variant="secondary" class="gap-1.5">
					<Layers class="size-3" />
					{activeGroupFilterName}
					<button
						type="button"
						onclick={() => (selectedGroupFilterId = null)}
						class="ml-0.5 hover:text-foreground"
						aria-label="Clear group filter"
					>
						×
					</button>
				</Badge>
			{/if}

			{#if hasActiveFilters}
				<Button variant="ghost" size="xs" onclick={clearFilters}>Reset</Button>
			{/if}
		</div>
	</div>

	<div class="grid gap-8 lg:grid-cols-3">
		<!-- Main Column: Tomorrow's Plan Builder -->
		<div class="space-y-6 lg:col-span-2">
			{#if filteredScheduled.length === 0 && filteredFlexible.length === 0}
				<div
					class="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed py-12 text-center"
				>
					<Sparkles class="size-7 text-muted-foreground/70" />
					<p class="text-sm font-medium">
						{hasActiveFilters
							? 'No items match the current filters.'
							: 'Tomorrow is a blank canvas.'}
					</p>
					<p class="text-xs text-muted-foreground">
						{hasActiveFilters
							? 'Try resetting your filters.'
							: 'Add a todo, pull items from your backlog, or schedule a work block.'}
					</p>
					{#if hasActiveFilters}
						<Button variant="outline" size="xs" onclick={clearFilters}>Clear filters</Button>
					{/if}
				</div>
			{:else}
				{#if filteredScheduled.length > 0}
					<section class="space-y-2">
						<div class="flex items-center justify-between">
							<h2 class="text-sm font-semibold tracking-tight">
								Scheduled ({filteredScheduled.length})
							</h2>
							<span class="text-xs text-muted-foreground">
								Click any time to move · ordered by day cycle
							</span>
						</div>

						<div class="divide-y border-t">
							{#each filteredScheduled as item (item.id)}
								<TomorrowPlanRow
									{item}
									showTimeColumn={true}
									onChangeTime={handleOpenChangeTime}
									onEditEstimate={handleOpenEditEstimate}
									onPostponePlusOne={handlePostponePlusOne}
									onPostponeDate={handleOpenPostponeDate}
									onUnplanTodo={handleUnplanTodo}
									onSkipRoutine={handleSkipRoutineTomorrow}
									onDeletePlanItem={handleDeletePlanItem}
									onFilterGroup={(gid) =>
										(selectedGroupFilterId = selectedGroupFilterId === gid ? null : gid)}
								/>
							{/each}
						</div>
					</section>
				{/if}

				{#if filteredFlexible.length > 0}
					<section class="space-y-2">
						<div class="flex items-center justify-between">
							<h2 class="text-sm font-semibold tracking-tight">
								Anytime Tomorrow ({filteredFlexible.length})
							</h2>
							<span class="text-xs text-muted-foreground">
								Reorder todos/blocks with ↑↓ or click Time to anchor
							</span>
						</div>

						<div class="divide-y border-t">
							{#each filteredFlexible as item (item.id)}
								{@const reorderIdx = reorderableFlexible.findIndex((x) => x.id === item.id)}
								<TomorrowPlanRow
									{item}
									showTimeColumn={false}
									canMoveUp={reorderIdx > 0}
									canMoveDown={reorderIdx >= 0 && reorderIdx < reorderableFlexible.length - 1}
									onMoveUp={(i) => reorderFlexible(i, -1)}
									onMoveDown={(i) => reorderFlexible(i, 1)}
									onChangeTime={handleOpenChangeTime}
									onEditEstimate={handleOpenEditEstimate}
									onPostponePlusOne={handlePostponePlusOne}
									onPostponeDate={handleOpenPostponeDate}
									onUnplanTodo={handleUnplanTodo}
									onSkipRoutine={handleSkipRoutineTomorrow}
									onDeletePlanItem={handleDeletePlanItem}
									onFilterGroup={(gid) =>
										(selectedGroupFilterId = selectedGroupFilterId === gid ? null : gid)}
								/>
							{/each}
						</div>
					</section>
				{/if}
			{/if}
		</div>

		<!-- Right Column: Planning Inbox -->
		<aside class="space-y-6">
			<!-- 1. Evening Triage: Unfinished Today -->
			{#if data.tomorrow.unfinishedToday.length > 0}
				<section class="space-y-2.5">
					<div class="flex items-center justify-between">
						<div class="flex items-center gap-1.5">
							<AlertCircle class="size-3.5 text-amber-500" />
							<h2 class="text-sm font-semibold tracking-tight">
								Unfinished Today ({data.tomorrow.unfinishedToday.length})
							</h2>
						</div>
						<Button href="/" variant="ghost" size="xs">Today</Button>
					</div>
					<p class="text-xs text-muted-foreground">
						Decide what to roll into tomorrow before ending your day.
					</p>

					<div class="max-h-64 divide-y overflow-y-auto border-y">
						{#each data.tomorrow.unfinishedToday as item (item.id)}
							{@const focus = getFocusMeta(item.focusLevel)}
							<div class="flex items-center justify-between gap-2 py-2">
								<div class="min-w-0 flex-1">
									<div class="flex items-center gap-1.5">
										<span class="size-1.5 shrink-0 rounded-full {focus.dotClass}"></span>
										<span class="truncate text-xs font-medium">{item.title}</span>
									</div>
									<div class="mt-0.5 flex items-center gap-1.5 text-[11px] text-muted-foreground">
										<span>{item.kind === 'ROUTINE' ? 'Routine' : item.subtitle}</span>
										{#if item.estimatedMinutes}
											<span class="tabular-nums">· ~{item.estimatedMinutes}m</span>
										{/if}
									</div>
								</div>

								<div class="flex shrink-0 items-center gap-1">
									<Button
										variant="outline"
										size="xs"
										class="h-6 px-2 text-[11px]"
										onclick={() => moveUnfinishedToTomorrow(item)}
										title="Move to tomorrow"
									>
										<ArrowRight class="size-3" />
										Move
									</Button>
									{#if item.kind === 'ROUTINE'}
										<Button
											variant="ghost"
											size="icon-sm"
											class="size-6 text-muted-foreground"
											onclick={() => skipUnfinishedTodayRoutine(item)}
											title="Skip today's occurrence"
										>
											<FastForward class="size-3" />
										</Button>
									{/if}
								</div>
							</div>
						{/each}
					</div>
				</section>
			{/if}

			<!-- 2. Activity Todo Backlog -->
			<section class="space-y-2.5">
				<div class="flex items-center justify-between">
					<div class="flex items-center gap-1.5">
						<ListTodo class="size-3.5 text-blue-500" />
						<h2 class="text-sm font-semibold tracking-tight">
							Todo Backlog ({data.tomorrow.backlogTodos.length})
						</h2>
					</div>
					<Button href="/activities" variant="ghost" size="xs">Activities</Button>
				</div>

				{#if data.tomorrow.backlogTodos.length === 0}
					<p class="py-2 text-xs text-muted-foreground">
						No unscheduled todos. Use "+ Activity Todo" to create one directly for tomorrow.
					</p>
				{:else}
					<div class="flex items-center gap-1.5">
						<Input
							bind:value={backlogSearch}
							placeholder="Search backlog..."
							class="h-7 flex-1 text-xs"
							aria-label="Search backlog todos"
						/>
						<Combobox
							bind:value={backlogActivityId}
							options={backlogActivityOptions}
							placeholder="All"
							searchPlaceholder="Filter activity..."
							class="h-7 w-32 text-xs"
							ariaLabel="Filter backlog by activity"
						/>
					</div>

					<div class="max-h-72 divide-y overflow-y-auto border-y">
						{#each filteredBacklog as todo (todo.id)}
							{@const focus = getFocusMeta(todo.focusLevel)}
							<div class="flex items-center justify-between gap-2 py-2">
								<div class="min-w-0 flex-1">
									<div class="flex items-center gap-1.5">
										<span class="size-1.5 shrink-0 rounded-full {focus.dotClass}"></span>
										<a
											href="/activities/{todo.activityId}/todos/{todo.id}"
											class="truncate text-xs font-medium hover:underline"
										>
											{todo.title}
										</a>
									</div>
									<div class="mt-0.5 flex items-center gap-1.5 text-[11px] text-muted-foreground">
										<span class="truncate">{todo.activityName}</span>
										{#if todo.estimatedMinutes}
											<span class="shrink-0 tabular-nums">· ~{todo.estimatedMinutes}m</span>
										{/if}
									</div>
								</div>

								<Button
									variant="outline"
									size="xs"
									class="h-6 shrink-0 px-2 text-[11px]"
									onclick={() => planBacklogTodoForTomorrow(todo)}
								>
									<Plus class="size-3" />
									Plan
								</Button>
							</div>
						{/each}
					</div>
				{/if}
			</section>

			<!-- 3. Upcoming Routines (+2..4 days) -->
			{#if data.tomorrow.upcomingRoutines.length > 0}
				<section class="space-y-2.5">
					<div class="flex items-center justify-between">
						<div class="flex items-center gap-1.5">
							<CalendarPlus class="size-3.5 text-emerald-500" />
							<h2 class="text-sm font-semibold tracking-tight">
								Upcoming Routines ({data.tomorrow.upcomingRoutines.length})
							</h2>
						</div>
						<Button href="/routines" variant="ghost" size="xs">Routines</Button>
					</div>
					<p class="text-xs text-muted-foreground">
						Due over the next few days — pull forward to bundle with tomorrow.
					</p>

					<div class="max-h-60 divide-y overflow-y-auto border-y">
						{#each data.tomorrow.upcomingRoutines as up (up.id)}
							{@const focus = getFocusMeta(up.focusLevel)}
							<div class="flex items-center justify-between gap-2 py-2">
								<div class="min-w-0 flex-1">
									<div class="flex items-center gap-1.5">
										<span class="size-1.5 shrink-0 rounded-full {focus.dotClass}"></span>
										<a
											href="/routines/{up.id}"
											class="truncate text-xs font-medium hover:underline"
										>
											{up.name}
										</a>
									</div>
									<div class="mt-0.5 flex items-center gap-1.5 text-[11px] text-muted-foreground">
										<span>+{up.daysAfterTomorrow}d ({up.projectedDate.slice(5)})</span>
										<span class="tabular-nums">· ~{up.estimatedMinutes}m</span>
									</div>
								</div>

								<Button
									variant="outline"
									size="xs"
									class="h-6 shrink-0 px-2 text-[11px]"
									onclick={() => pullUpcomingRoutineToTomorrow(up.id, up.name)}
								>
									<CalendarPlus class="size-3" />
									Pull
								</Button>
							</div>
						{/each}
					</div>
				</section>
			{/if}

			<!-- 4. Tomorrow's Routine Groups -->
			{#if data.tomorrow.routineGroups.length > 0}
				<section class="space-y-2.5">
					<div class="flex items-center gap-1.5">
						<Layers class="size-3.5 text-indigo-500" />
						<h2 class="text-sm font-semibold tracking-tight">Tomorrow's Routine Groups</h2>
					</div>

					<div class="space-y-1.5">
						{#each data.tomorrow.routineGroups as grp (grp.groupId)}
							{@const color = getCategoryColor(grp.categoryColor)}
							{@const isFiltered = selectedGroupFilterId === grp.groupId}
							<button
								type="button"
								onclick={() => (selectedGroupFilterId = isFiltered ? null : grp.groupId)}
								class="flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition-colors {isFiltered
									? 'border-indigo-500/50 bg-indigo-500/5'
									: 'bg-card hover:bg-muted/30'}"
							>
								<div class="min-w-0">
									<div class="flex items-center gap-1.5">
										<span class="size-2 shrink-0 rounded-full {color.dotClass}"></span>
										<span class="truncate text-xs font-medium">{grp.name}</span>
										{#if grp.preferredTime}
											<Badge
												variant="outline"
												class="h-4 px-1 text-[10px] font-normal tabular-nums"
											>
												{grp.preferredTime}
											</Badge>
										{/if}
									</div>
								</div>
								<span class="shrink-0 text-xs text-muted-foreground tabular-nums">
									{grp.routineCount} · ~{formatDuration(grp.totalEstimatedMinutes * 60)}
								</span>
							</button>
						{/each}
					</div>
				</section>
			{/if}
		</aside>
	</div>
</div>

<!-- Dialogs -->
<QuickAddTomorrowDialog
	bind:open={quickAddOpen}
	initialMode={quickAddMode}
	tomorrowStr={data.tomorrow.tomorrowStr}
	activities={data.tomorrow.activities}
	onClose={() => (quickAddOpen = false)}
/>

<Dialog.Root
	open={changeTimeTarget !== null}
	onOpenChange={(isOpen) => {
		if (!isOpen) changeTimeTarget = null;
	}}
>
	<Dialog.Content class="sm:max-w-md">
		<Dialog.Header>
			<Dialog.Title>Set time for "{changeTimeTarget?.title ?? ''}"</Dialog.Title>
			<Dialog.Description>
				Assign a time block for tomorrow, or clear the time to move it to Anytime Tomorrow.
			</Dialog.Description>
		</Dialog.Header>
		<div class="space-y-2 py-2">
			<Label>Time</Label>
			<TimePicker bind:value={changeTimeValue} placeholder="HH:MM (optional)" class="w-full" />
		</div>
		<Dialog.Footer>
			<Button type="button" variant="ghost" onclick={() => (changeTimeTarget = null)}>
				{m.common_cancel()}
			</Button>
			<Button type="button" onclick={submitChangeTime}>Save time</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>

<Dialog.Root
	open={editEstimateTarget !== null}
	onOpenChange={(isOpen) => {
		if (!isOpen) editEstimateTarget = null;
	}}
>
	<Dialog.Content class="sm:max-w-md">
		<Dialog.Header>
			<Dialog.Title>Edit estimate for "{editEstimateTarget?.title ?? ''}"</Dialog.Title>
			<Dialog.Description>
				Adjust the estimated duration in minutes to keep tomorrow's workload realistic.
			</Dialog.Description>
		</Dialog.Header>
		<div class="space-y-2 py-2">
			<Label for="edit-est-min">Duration (minutes)</Label>
			<Input id="edit-est-min" type="number" min={1} max={720} bind:value={editEstimateMinutes} />
		</div>
		<Dialog.Footer>
			<Button type="button" variant="ghost" onclick={() => (editEstimateTarget = null)}>
				{m.common_cancel()}
			</Button>
			<Button type="button" onclick={submitEditEstimate}>Save estimate</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>

<Dialog.Root
	open={postponeTarget !== null}
	onOpenChange={(isOpen) => {
		if (!isOpen) postponeTarget = null;
	}}
>
	<Dialog.Content class="sm:max-w-md">
		<Dialog.Header>
			<Dialog.Title>Move "{postponeTarget?.title ?? ''}"</Dialog.Title>
			<Dialog.Description>Choose another date for this item.</Dialog.Description>
		</Dialog.Header>
		<div class="space-y-2 py-2">
			<Label>Target date</Label>
			<DatePicker bind:value={postponeDateValue} placeholder="Pick a date..." class="w-full" />
		</div>
		<Dialog.Footer>
			<Button type="button" variant="ghost" onclick={() => (postponeTarget = null)}>
				{m.common_cancel()}
			</Button>
			<Button
				type="button"
				disabled={!postponeTarget || !postponeDateValue}
				onclick={() => {
					if (postponeTarget && postponeDateValue) {
						moveItemToDate(postponeTarget, postponeDateValue, postponeDateValue);
					}
				}}
			>
				Save date
			</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>

<ScheduleSettingsDialog
	bind:open={scheduleDialogOpen}
	currentWakeTime={data.tomorrow.schedule.wakeTime}
	currentBedTime={data.tomorrow.schedule.bedTime}
	currentSleepTargetMinutes={data.user.sleepTargetMinutes}
	onClose={() => (scheduleDialogOpen = false)}
/>
