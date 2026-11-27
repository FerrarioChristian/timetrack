<script lang="ts">
	import { enhance } from '$app/forms';
	import { goto, invalidateAll } from '$app/navigation';
	import Play from '@lucide/svelte/icons/play';
	import Square from '@lucide/svelte/icons/square';
	import Timer from '@lucide/svelte/icons/timer';
	import Star from '@lucide/svelte/icons/star';
	import Search from '@lucide/svelte/icons/search';
	import CheckCircle2 from '@lucide/svelte/icons/check-circle-2';
	import CalendarPlus from '@lucide/svelte/icons/calendar-plus';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import Layers from '@lucide/svelte/icons/layers';
	import MoreHorizontal from '@lucide/svelte/icons/more-horizontal';
	import ExternalLink from '@lucide/svelte/icons/external-link';
	import Moon from '@lucide/svelte/icons/moon';
	import Undo2 from '@lucide/svelte/icons/undo-2';
	import Hash from '@lucide/svelte/icons/hash';
	import { toast } from 'svelte-sonner';
	import * as Alert from '#lib/components/ui/alert/index.js';
	import * as Collapsible from '#lib/components/ui/collapsible/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import * as DropdownMenu from '#lib/components/ui/dropdown-menu/index.js';
	import * as ContextMenu from '#lib/components/ui/context-menu/index.js';
	import * as Select from '#lib/components/ui/select/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import Combobox, { type ComboboxOption } from '#lib/components/shared/Combobox.svelte';
	import DatePicker from '#lib/components/shared/DatePicker.svelte';
	import TimePicker from '#lib/components/shared/TimePicker.svelte';
	import DailyBudgetCard from '#lib/components/dashboard/DailyBudgetCard.svelte';
	import ActiveSessionsStrip from '#lib/components/dashboard/ActiveSessionsStrip.svelte';
	import TodayAgendaRow from '#lib/components/dashboard/TodayAgendaRow.svelte';
	import RoutineTimerDialog from '#lib/components/routines/RoutineTimerDialog.svelte';
	import SessionRunnerDialog from '#lib/components/routines/SessionRunnerDialog.svelte';
	import SleepLogDialog from '#lib/components/sleep/SleepLogDialog.svelte';
	import ScheduleSettingsDialog from '#lib/components/sleep/ScheduleSettingsDialog.svelte';
	import { getCategoryColor } from '#lib/utils/colors.js';
	import { addDays } from '#lib/utils/date.js';
	import {
		FOCUS_LEVELS,
		FOCUS_LEVEL_META,
		getFocusMeta,
		type FocusLevel
	} from '#lib/utils/focus.js';
	import { postJson, toastWithUndo } from '#lib/utils/toast.js';
	import { pomodoro } from '#lib/stores/pomodoro.svelte.js';
	import { timerFlow } from '#lib/stores/timer-flow.svelte.js';
	import type { RoutineSessionSummary, RoutineView } from '#lib/server/services/routine.service.js';
	import type {
		QuickStartActivityView,
		TodayAgendaItem
	} from '#lib/server/services/today.service.js';
	import * as m from '#lib/paraglide/messages.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let searchQuery = $state('');
	let selectedCategoryId = $state<string>('all');
	let selectedFocusLevels = $state<FocusLevel[]>([]);
	let selectedTagId = $state<string>('all');
	let selectedGroupFilterId = $state<string | null>(null);

	let sleepDialogOpen = $state(false);
	let scheduleDialogOpen = $state(false);
	let timerRoutine = $state<RoutineView | null>(null);
	let timerOpen = $state(false);
	let runnerSession = $state<RoutineSessionSummary | null>(null);
	let runnerOpen = $state(false);
	let completedOpen = $state(false);
	let expandedGroupIds = $state<Record<string, boolean>>({});

	// Interactive action dialogs
	let logDurationTarget = $state<TodayAgendaItem | null>(null);
	let logDurationMinutes = $state(10);
	let logDurationNotes = $state('');

	let changeTimeTarget = $state<TodayAgendaItem | null>(null);
	let changeTimeValue = $state('');

	let postponeDateTarget = $state<TodayAgendaItem | null>(null);
	let postponeDateValue = $state('');

	// Hidden progressive-enhancement forms
	let completeRoutineForm: HTMLFormElement | undefined = $state();
	let completeRoutineId = $state('');
	let completeRoutineTitle = $state('');
	let completeRoutineDurationSec = $state('');
	let completeRoutineNotes = $state('');

	let postponeRoutineForm: HTMLFormElement | undefined = $state();
	let postponeRoutineId = $state('');
	let postponeRoutineTitle = $state('');
	let postponeRoutineUntilDate = $state('');

	let skipRoutineForm: HTMLFormElement | undefined = $state();
	let skipRoutineId = $state('');
	let skipRoutineTitle = $state('');

	let toggleTodoForm: HTMLFormElement | undefined = $state();
	let toggleTodoId = $state('');
	let toggleTodoTitle = $state('');
	let toggleTodoWasDone = $state(false);

	let togglePlanForm: HTMLFormElement | undefined = $state();
	let togglePlanId = $state('');
	let togglePlanTitle = $state('');
	let togglePlanWasDone = $state(false);

	let formattedToday = $derived(
		new Intl.DateTimeFormat('en-US', {
			weekday: 'long',
			month: 'long',
			day: 'numeric'
		}).format(new Date(`${data.today.todayStr}T12:00:00Z`))
	);

	let categoryFilterOptions = $derived<ComboboxOption[]>([
		{ value: 'all', label: 'All categories' },
		...data.today.categories.map((c) => ({
			value: c.id,
			label: c.name,
			dotClass: getCategoryColor(c.color).dotClass
		}))
	]);

	let tagFilterOptions = $derived<ComboboxOption[]>([
		{ value: 'all', label: 'All tags' },
		...data.today.tags.map((t) => ({
			value: t.id,
			label: `#${t.name}`,
			dotClass: getCategoryColor(t.color).dotClass,
			keywords: [t.name]
		}))
	]);

	let focusTriggerLabel = $derived.by(() => {
		if (selectedFocusLevels.length === 0 || selectedFocusLevels.length === FOCUS_LEVELS.length) {
			return 'All focus levels';
		}
		if (selectedFocusLevels.length === 1) {
			return FOCUS_LEVEL_META[selectedFocusLevels[0]].label;
		}
		return `${selectedFocusLevels.length} focus levels`;
	});

	function matchesAgendaFilters(item: TodayAgendaItem): boolean {
		if (selectedFocusLevels.length > 0 && !selectedFocusLevels.includes(item.focusLevel)) {
			return false;
		}
		if (selectedCategoryId !== 'all' && item.categoryId !== selectedCategoryId) return false;
		if (selectedTagId !== 'all' && !item.tagIds.includes(selectedTagId)) return false;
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

	let filteredScheduled = $derived(data.today.agendaScheduled.filter(matchesAgendaFilters));
	let filteredFlexible = $derived(data.today.agendaFlexible.filter(matchesAgendaFilters));

	let nextScheduledId = $derived(
		filteredScheduled.find(
			(i) =>
				!i.completed &&
				i.dayOffsetMinutes !== null &&
				i.dayOffsetMinutes >= data.today.dayCycle.currentDayOffsetMinutes
		)?.id ??
			filteredScheduled[0]?.id ??
			null
	);

	let hasActiveFilters = $derived(
		searchQuery.trim() !== '' ||
			selectedCategoryId !== 'all' ||
			selectedFocusLevels.length > 0 ||
			selectedTagId !== 'all' ||
			selectedGroupFilterId !== null
	);

	function clearFilters() {
		searchQuery = '';
		selectedCategoryId = 'all';
		selectedFocusLevels = [];
		selectedTagId = 'all';
		selectedGroupFilterId = null;
	}

	// Quick Start: show favorites if user has starred any, otherwise top 5 activities
	let displayedQuickActivities = $derived.by(() => {
		const base = data.today.hasFavoriteActivities
			? data.today.quickActivities.filter((a) => a.isFavorite)
			: data.today.quickActivities.slice(0, 5);
		const q = searchQuery.trim().toLowerCase();
		return base.filter((a) => {
			if (selectedFocusLevels.length > 0 && !selectedFocusLevels.includes(a.focusLevel)) {
				return false;
			}
			if (selectedCategoryId !== 'all' && a.categoryId !== selectedCategoryId) return false;
			if (selectedTagId !== 'all' && !a.tags.some((t) => t.id === selectedTagId)) return false;
			if (q) {
				const hay =
					`${a.name} ${a.categoryName ?? ''} ${a.tags.map((t) => t.name).join(' ')}`.toLowerCase();
				if (!hay.includes(q)) return false;
			}
			return true;
		});
	});

	let filteredRoutineGroups = $derived.by(() => {
		const q = searchQuery.trim().toLowerCase();
		return data.today.dueSessionGroups.filter((g) => {
			if (selectedCategoryId !== 'all' && g.categoryId !== selectedCategoryId) return false;
			if (q) {
				const hay =
					`${g.sessionGroup} ${g.categoryName ?? ''} ${g.dueRoutines.map((r) => r.name).join(' ')}`.toLowerCase();
				if (!hay.includes(q)) return false;
			}
			return true;
		});
	});

	let activeGroupFilterName = $derived(
		selectedGroupFilterId
			? (data.today.dueSessionGroups.find((g) => g.groupId === selectedGroupFilterId)
					?.sessionGroup ?? null)
			: null
	);

	let totalCompletedCount = $derived(
		data.today.completedTodosToday.length + data.today.completedRoutinesToday.length
	);

	// Handlers
	function handleCompleteItem(item: TodayAgendaItem) {
		if (item.kind === 'ROUTINE' && item.routineId) {
			completeRoutineId = item.routineId;
			completeRoutineTitle = item.title;
			completeRoutineDurationSec = '';
			completeRoutineNotes = '';
			queueMicrotask(() => completeRoutineForm?.requestSubmit());
		} else if (item.kind === 'TODO' && item.todoId) {
			toggleTodoId = item.todoId;
			toggleTodoTitle = item.title;
			toggleTodoWasDone = item.completed;
			queueMicrotask(() => toggleTodoForm?.requestSubmit());
		} else if (item.kind === 'PLAN' && item.planItemId) {
			togglePlanId = item.planItemId;
			togglePlanTitle = item.title;
			togglePlanWasDone = item.completed;
			queueMicrotask(() => togglePlanForm?.requestSubmit());
		}
	}

	function handleOpenLogDuration(item: TodayAgendaItem) {
		logDurationTarget = item;
		logDurationMinutes = item.estimatedMinutes ?? 10;
		logDurationNotes = '';
	}

	function submitLogDuration() {
		if (!logDurationTarget?.routineId) return;
		completeRoutineId = logDurationTarget.routineId;
		completeRoutineTitle = logDurationTarget.title;
		completeRoutineDurationSec = String(Math.max(1, Math.round(logDurationMinutes)) * 60);
		completeRoutineNotes = logDurationNotes.trim();
		logDurationTarget = null;
		queueMicrotask(() => completeRoutineForm?.requestSubmit());
	}

	function handleOpenRoutineTimer(item: TodayAgendaItem) {
		if (!item.routine) return;
		timerRoutine = item.routine;
		timerOpen = true;
	}

	function handleRunGroup(groupId: string) {
		const summary = data.today.dueSessionGroups.find((g) => g.groupId === groupId);
		if (!summary || summary.dueRoutines.length === 0) {
			toast('No due routines in this group');
			return;
		}
		runnerSession = summary;
		runnerOpen = true;
	}

	function handleOpenChangeTime(item: TodayAgendaItem) {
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
					? `Moved "${target.title}" to ${nextTime}`
					: `Removed fixed time for "${target.title}"`,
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

	async function rescheduleItemToDate(item: TodayAgendaItem, targetDate: string, label: string) {
		if (item.kind === 'ROUTINE' && item.routineId) {
			postponeRoutineId = item.routineId;
			postponeRoutineTitle = item.title;
			postponeRoutineUntilDate = targetDate;
			postponeDateTarget = null;
			queueMicrotask(() => postponeRoutineForm?.requestSubmit());
			return;
		}

		if (item.kind === 'TODO' && item.todoId) {
			const prevDate = item.plannedDate;
			const ok = await postJson(`/api/todos/${item.todoId}/reschedule`, {
				plannedDate: targetDate
			});
			if (ok) {
				postponeDateTarget = null;
				await invalidateAll();
				toastWithUndo(
					`Moved "${item.title}" to ${label}`,
					() => postJson(`/api/todos/${item.todoId}/reschedule`, { plannedDate: prevDate }),
					{ undoSuccessMessage: `Restored "${item.title}"` }
				);
			} else {
				toast.error('Could not reschedule todo');
			}
			return;
		}

		if (item.kind === 'PLAN' && item.planItemId) {
			const prevDate = item.plannedDate ?? data.today.todayStr;
			const ok = await postJson(`/api/plan-items/${item.planItemId}/reschedule`, {
				date: targetDate
			});
			if (ok) {
				postponeDateTarget = null;
				await invalidateAll();
				toastWithUndo(
					`Moved "${item.title}" to ${label}`,
					() => postJson(`/api/plan-items/${item.planItemId}/reschedule`, { date: prevDate }),
					{ undoSuccessMessage: `Restored "${item.title}"` }
				);
			} else {
				toast.error('Could not reschedule item');
			}
		}
	}

	function handlePostponeTomorrow(item: TodayAgendaItem) {
		rescheduleItemToDate(item, addDays(data.today.todayStr, 1), 'tomorrow');
	}

	function handleOpenPostponeDate(item: TodayAgendaItem) {
		postponeDateTarget = item;
		postponeDateValue = '';
	}

	function handleSkipRoutine(item: TodayAgendaItem) {
		if (!item.routineId) return;
		skipRoutineId = item.routineId;
		skipRoutineTitle = item.title;
		queueMicrotask(() => skipRoutineForm?.requestSubmit());
	}

	async function undoRoutineCompletion(routineId: string, routineName: string) {
		const ok = await postJson(`/api/routines/${routineId}/undo`);
		if (ok) {
			await invalidateAll();
			toast(`Undid "${routineName}"`);
		} else {
			toast.error('Could not undo completion');
		}
	}

	async function reopenTodo(todoId: string, todoTitle: string) {
		const ok = await postJson(`/api/todos/${todoId}/toggle`);
		if (ok) {
			await invalidateAll();
			toast(`Reopened "${todoTitle}"`);
		} else {
			toast.error('Could not reopen todo');
		}
	}

	async function toggleQuickFavorite(act: QuickStartActivityView) {
		const res = await fetch(`/api/activities/${act.id}/favorite`, { method: 'POST' });
		if (res.ok) {
			const json = await res.json().catch(() => ({}));
			toast(
				json.isFavorite
					? `Pinned "${act.name}" to Quick Start`
					: `Removed "${act.name}" from Quick Start`
			);
			await invalidateAll();
		} else {
			toast.error('Could not update favorite');
		}
	}
</script>

<svelte:head>
	<title>{m.today_title()} · {m.app_name()}</title>
</svelte:head>

<form
	bind:this={completeRoutineForm}
	method="POST"
	action="?/complete"
	class="hidden"
	use:enhance={() => {
		const id = completeRoutineId;
		const title = completeRoutineTitle;
		return async ({ result, update }) => {
			if (result.type === 'success') {
				toastWithUndo(`Completed "${title}"`, () => postJson(`/api/routines/${id}/undo`), {
					undoSuccessMessage: `Undid "${title}"`
				});
			}
			await update();
		};
	}}
>
	<input type="hidden" name="id" value={completeRoutineId} />
	{#if completeRoutineDurationSec}
		<input type="hidden" name="actualDurationSeconds" value={completeRoutineDurationSec} />
	{/if}
	{#if completeRoutineNotes}
		<input type="hidden" name="notes" value={completeRoutineNotes} />
	{/if}
</form>

<form
	bind:this={postponeRoutineForm}
	method="POST"
	action="?/postpone"
	class="hidden"
	use:enhance={() => {
		const id = postponeRoutineId;
		const title = postponeRoutineTitle;
		const untilDate = postponeRoutineUntilDate;
		return async ({ result, update }) => {
			if (result.type === 'success') {
				toastWithUndo(
					untilDate
						? `Postponed "${title}" until ${untilDate}`
						: `Postponed "${title}" to tomorrow`,
					() => postJson(`/api/routines/${id}/clear-schedule`),
					{ undoSuccessMessage: `Restored "${title}" to today` }
				);
			}
			await update();
		};
	}}
>
	<input type="hidden" name="id" value={postponeRoutineId} />
	{#if postponeRoutineUntilDate}
		<input type="hidden" name="untilDate" value={postponeRoutineUntilDate} />
	{/if}
</form>

<form
	bind:this={skipRoutineForm}
	method="POST"
	action="?/skip"
	class="hidden"
	use:enhance={() => {
		const id = skipRoutineId;
		const title = skipRoutineTitle;
		return async ({ result, update }) => {
			if (result.type === 'success') {
				toastWithUndo(
					`Skipped occurrence of "${title}"`,
					() => postJson(`/api/routines/${id}/clear-schedule`),
					{ undoSuccessMessage: `Restored "${title}"` }
				);
			}
			await update();
		};
	}}
>
	<input type="hidden" name="id" value={skipRoutineId} />
</form>

<form
	bind:this={toggleTodoForm}
	method="POST"
	action="?/toggleTodo"
	class="hidden"
	use:enhance={() => {
		const id = toggleTodoId;
		const title = toggleTodoTitle;
		const wasDone = toggleTodoWasDone;
		return async ({ result, update }) => {
			if (result.type === 'success') {
				toastWithUndo(
					wasDone ? `Reopened "${title}"` : `Completed "${title}"`,
					() => postJson(`/api/todos/${id}/toggle`),
					{ undoSuccessMessage: wasDone ? `Marked "${title}" done again` : `Reopened "${title}"` }
				);
			}
			await update();
		};
	}}
>
	<input type="hidden" name="todoId" value={toggleTodoId} />
</form>

<form
	bind:this={togglePlanForm}
	method="POST"
	action="?/togglePlanItem"
	class="hidden"
	use:enhance={() => {
		const id = togglePlanId;
		const title = togglePlanTitle;
		const wasDone = togglePlanWasDone;
		return async ({ result, update }) => {
			if (result.type === 'success') {
				toastWithUndo(
					wasDone ? `Reopened "${title}"` : `Completed "${title}"`,
					() => postJson(`/api/plan-items/${id}/toggle`),
					{ undoSuccessMessage: wasDone ? `Marked "${title}" done again` : `Reopened "${title}"` }
				);
			}
			await update();
		};
	}}
>
	<input type="hidden" name="id" value={togglePlanId} />
</form>

<div class="space-y-5">
	<DailyBudgetCard
		formattedDate={formattedToday}
		isAfterMidnightNow={data.today.dayCycle.isAfterMidnightNow}
		rolloverHHMM={data.today.dayCycle.rolloverHHMM}
		budget={data.today.budget}
		wakeTime={data.today.schedule.wakeTime}
		bedTime={data.today.schedule.bedTime}
		onOpenSchedule={() => (scheduleDialogOpen = true)}
		onOpenSleep={() => (sleepDialogOpen = true)}
	/>

	{#if !data.today.sleep.todayLog}
		<Alert.Root class="pr-28">
			<Moon class="size-4 text-indigo-500" />
			<Alert.Title>Log last night's sleep</Alert.Title>
			<Alert.Description>
				Enter your sleep window to calibrate today's waking budget. Full history lives in
				Statistics.
			</Alert.Description>
			<Alert.Action>
				<Button size="sm" variant="outline" onclick={() => (sleepDialogOpen = true)}>
					{m.sleep_log()}
				</Button>
			</Alert.Action>
		</Alert.Root>
	{/if}

	<ActiveSessionsStrip sessions={data.today.activeSessions} />

	<!-- Unified Search & Filter Bar -->
	<div class="flex flex-wrap items-center gap-2">
		<div class="relative min-w-48 flex-1 sm:max-w-xs">
			<Search
				class="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground"
			/>
			<Input
				bind:value={searchQuery}
				placeholder="Search tasks, routines, groups..."
				class="h-8 pl-8 text-sm"
				aria-label="Search today"
			/>
		</div>

		{#if data.today.categories.length > 0}
			<Combobox
				bind:value={selectedCategoryId}
				options={categoryFilterOptions}
				placeholder="All categories"
				searchPlaceholder="Filter by category..."
				class="h-8 min-w-36"
				ariaLabel="Filter today by category"
			/>
		{/if}

		{#if data.today.tags.length > 0}
			<Combobox
				bind:value={selectedTagId}
				options={tagFilterOptions}
				placeholder="All tags"
				searchPlaceholder="Filter by tag..."
				class="h-8 min-w-32"
				ariaLabel="Filter today by tag"
			/>
		{/if}

		<Select.Root type="multiple" bind:value={selectedFocusLevels}>
			<Select.Trigger size="sm" class="min-w-40" aria-label="Filter today by focus level">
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

	<div class="grid gap-8 lg:grid-cols-3">
		<!-- Main Column: Unified deduplicated Today Agenda -->
		<div class="space-y-6 lg:col-span-2">
			{#if filteredScheduled.length === 0 && filteredFlexible.length === 0}
				<div
					class="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed py-12 text-center"
				>
					<CheckCircle2 class="size-7 text-emerald-500" />
					<p class="text-sm font-medium">
						{hasActiveFilters
							? 'No items match the current filters.'
							: m.dashboard_today_routines_empty()}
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
							<span class="text-xs text-muted-foreground">Ordered by your day cycle</span>
						</div>

						<div class="divide-y border-t">
							{#each filteredScheduled as item (item.id)}
								<TodayAgendaRow
									{item}
									isNext={item.id === nextScheduledId}
									showTimeColumn={true}
									onCompleteItem={handleCompleteItem}
									onLogDuration={handleOpenLogDuration}
									onOpenRoutineTimer={handleOpenRoutineTimer}
									onRunGroup={handleRunGroup}
									onChangeTime={handleOpenChangeTime}
									onPostponeTomorrow={handlePostponeTomorrow}
									onPostponeDate={handleOpenPostponeDate}
									onSkipRoutine={handleSkipRoutine}
								/>
							{/each}
						</div>
					</section>
				{/if}

				{#if filteredFlexible.length > 0}
					<section class="space-y-2">
						<div class="flex items-center justify-between">
							<h2 class="text-sm font-semibold tracking-tight">
								Anytime Today ({filteredFlexible.length})
							</h2>
							<span class="text-xs text-muted-foreground">
								Flexible routines, todos &amp; plan items
							</span>
						</div>

						<div class="divide-y border-t">
							{#each filteredFlexible as item (item.id)}
								<TodayAgendaRow
									{item}
									showTimeColumn={false}
									onCompleteItem={handleCompleteItem}
									onLogDuration={handleOpenLogDuration}
									onOpenRoutineTimer={handleOpenRoutineTimer}
									onRunGroup={handleRunGroup}
									onChangeTime={handleOpenChangeTime}
									onPostponeTomorrow={handlePostponeTomorrow}
									onPostponeDate={handleOpenPostponeDate}
									onSkipRoutine={handleSkipRoutine}
								/>
							{/each}
						</div>
					</section>
				{/if}
			{/if}

			{#if totalCompletedCount > 0}
				<section class="pt-2">
					<Collapsible.Root bind:open={completedOpen}>
						<Collapsible.Trigger
							class="flex w-full items-center justify-between py-1 text-left text-xs font-medium text-muted-foreground hover:text-foreground"
						>
							<span class="inline-flex items-center gap-2">
								<CheckCircle2 class="size-3.5 text-emerald-500" />
								Completed today ({totalCompletedCount})
							</span>
							<ChevronDown
								class="size-3.5 transition-transform {completedOpen ? 'rotate-180' : ''}"
							/>
						</Collapsible.Trigger>
						<Collapsible.Content class="mt-2 divide-y border-t">
							{#each data.today.completedRoutinesToday as r (r.id)}
								<div class="flex items-center justify-between gap-2 py-2 text-sm">
									<a
										href="/routines/{r.id}"
										class="truncate text-muted-foreground line-through hover:text-foreground"
									>
										{r.name}
									</a>
									<Button
										variant="ghost"
										size="xs"
										onclick={() => undoRoutineCompletion(r.id, r.name)}
									>
										<Undo2 class="size-3.5" />
										Undo
									</Button>
								</div>
							{/each}
							{#each data.today.completedTodosToday as t (t.id)}
								<div class="flex items-center justify-between gap-2 py-2 text-sm">
									<a
										href="/activities/{t.activityId}/todos/{t.id}"
										class="truncate text-muted-foreground line-through hover:text-foreground"
									>
										{t.title}
										<span class="text-xs opacity-70">· {t.activityName}</span>
									</a>
									<Button variant="ghost" size="xs" onclick={() => reopenTodo(t.id, t.title)}>
										<Undo2 class="size-3.5" />
										Undo
									</Button>
								</div>
							{/each}
						</Collapsible.Content>
					</Collapsible.Root>
				</section>
			{/if}
		</div>

		<!-- Right Sidebar: Customizable Quick Start + Routine Groups -->
		<aside class="space-y-6">
			<!-- 1. Quick Start (Favorites) -->
			<section class="space-y-2.5">
				<div class="flex items-center justify-between">
					<div class="flex items-center gap-1.5">
						<Star class="size-3.5 fill-amber-400 text-amber-400" />
						<h2 class="text-sm font-semibold tracking-tight">Quick Start</h2>
					</div>
					<Button href="/activities" variant="ghost" size="xs">All activities</Button>
				</div>

				{#if !data.today.hasFavoriteActivities && data.today.quickActivities.length > 0}
					<p class="text-xs text-muted-foreground">
						Star your go-to activities to customize this list.
					</p>
				{/if}

				{#if displayedQuickActivities.length === 0}
					<p class="py-3 text-xs text-muted-foreground">No matching activities.</p>
				{:else}
					<div class="divide-y border-y">
						{#each displayedQuickActivities as act (act.id)}
							{@const focus = getFocusMeta(act.focusLevel)}
							{@const color = getCategoryColor(act.categoryColor)}
							<ContextMenu.Root>
								<ContextMenu.Trigger>
									{#snippet child({ props })}
										<div {...props} class="flex items-center justify-between gap-2 py-2.5">
											<div class="min-w-0 flex-1">
												<div class="flex items-center gap-1.5">
													<span class="size-2 shrink-0 rounded-full {focus.dotClass}"></span>
													<a
														href="/activities/{act.id}"
														class="truncate text-sm font-medium hover:underline"
													>
														{act.name}
													</a>
												</div>
												<div
													class="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground"
												>
													{#if act.categoryName}
														<Badge
															variant="outline"
															class="h-4.5 px-1.5 text-[11px] font-normal {color.badgeClass}"
														>
															{act.categoryName}
														</Badge>
													{/if}
													{#each act.tags as tag (tag.id)}
														<span class="inline-flex items-center gap-0.5">
															<Hash class="size-2.5 opacity-70" />{tag.name}
														</span>
													{/each}
												</div>
											</div>

											<div class="flex shrink-0 items-center gap-1">
												{#if act.isRunning}
													<Button
														variant="destructive"
														size="xs"
														disabled={timerFlow.busy}
														onclick={() => timerFlow.requestStopByActivityId(act.id, act.name)}
													>
														<Square class="size-3 fill-current" />
														Stop
													</Button>
												{:else}
													<Button
														variant="outline"
														size="xs"
														disabled={timerFlow.busy}
														onclick={() =>
															timerFlow.requestStart({
																activityId: act.id,
																activityName: act.name,
																focusLevel: act.focusLevel,
																openTodos: act.openTodos
															})}
													>
														<Play class="size-3" />
														Start
													</Button>
												{/if}

												<DropdownMenu.Root>
													<DropdownMenu.Trigger>
														{#snippet child({ props })}
															<Button
																{...props}
																variant="ghost"
																size="icon-sm"
																class="size-7 text-muted-foreground"
																aria-label={m.common_actions()}
															>
																<MoreHorizontal class="size-3.5" />
															</Button>
														{/snippet}
													</DropdownMenu.Trigger>
													<DropdownMenu.Content align="end">
														<DropdownMenu.Item
															onclick={() =>
																pomodoro.openForActivity(act.id, act.name, {
																	focusLevel: act.focusLevel,
																	openTodos: act.openTodos
																})}
														>
															<Timer class="size-4 text-amber-500" />
															{m.activities_pomodoro()}
														</DropdownMenu.Item>
														<DropdownMenu.Item onclick={() => toggleQuickFavorite(act)}>
															<Star
																class="size-4 {act.isFavorite
																	? 'fill-amber-400 text-amber-400'
																	: ''}"
															/>
															{act.isFavorite ? 'Remove from Quick Start' : 'Pin to Quick Start'}
														</DropdownMenu.Item>
														<DropdownMenu.Separator />
														<DropdownMenu.Item onclick={() => goto(`/activities/${act.id}`)}>
															<ExternalLink class="size-4" />
															Open details
														</DropdownMenu.Item>
													</DropdownMenu.Content>
												</DropdownMenu.Root>
											</div>
										</div>
									{/snippet}
								</ContextMenu.Trigger>
								<ContextMenu.Content>
									{#if act.isRunning}
										<ContextMenu.Item
											onclick={() => timerFlow.requestStopByActivityId(act.id, act.name)}
										>
											<Square class="size-4 fill-current text-destructive" />
											Stop
										</ContextMenu.Item>
									{:else}
										<ContextMenu.Item
											onclick={() =>
												timerFlow.requestStart({
													activityId: act.id,
													activityName: act.name,
													focusLevel: act.focusLevel,
													openTodos: act.openTodos
												})}
										>
											<Play class="size-4" />
											Start
										</ContextMenu.Item>
									{/if}
									<ContextMenu.Item
										onclick={() =>
											pomodoro.openForActivity(act.id, act.name, {
												focusLevel: act.focusLevel,
												openTodos: act.openTodos
											})}
									>
										<Timer class="size-4 text-amber-500" />
										{m.activities_pomodoro()}
									</ContextMenu.Item>
									<ContextMenu.Item onclick={() => toggleQuickFavorite(act)}>
										<Star class="size-4 {act.isFavorite ? 'fill-amber-400 text-amber-400' : ''}" />
										{act.isFavorite ? 'Remove from Quick Start' : 'Pin to Quick Start'}
									</ContextMenu.Item>
									<ContextMenu.Separator />
									<ContextMenu.Item onclick={() => goto(`/activities/${act.id}`)}>
										<ExternalLink class="size-4" />
										Open details
									</ContextMenu.Item>
								</ContextMenu.Content>
							</ContextMenu.Root>
						{/each}
					</div>
				{/if}
			</section>

			<!-- 2. Routine Groups (batch launchers) -->
			<section class="space-y-2.5">
				<div class="flex items-center justify-between">
					<div class="flex items-center gap-1.5">
						<Layers class="size-3.5 text-indigo-500" />
						<h2 class="text-sm font-semibold tracking-tight">Routine Groups</h2>
					</div>
					<Button href="/routines" variant="ghost" size="xs">Manage</Button>
				</div>

				{#if filteredRoutineGroups.length === 0}
					<p class="py-2 text-xs text-muted-foreground">No routine groups due today.</p>
				{:else}
					<div class="space-y-2">
						{#each filteredRoutineGroups as grp (grp.groupId)}
							{@const color = getCategoryColor(grp.categoryColor)}
							{@const isFiltered = selectedGroupFilterId === grp.groupId}
							{@const isExpanded = Boolean(expandedGroupIds[grp.groupId])}
							<div
								class="rounded-xl border px-3 py-2.5 transition-colors {isFiltered
									? 'border-indigo-500/50 bg-indigo-500/5'
									: 'bg-card'}"
							>
								<div class="flex items-start justify-between gap-2">
									<button
										type="button"
										onclick={() => (selectedGroupFilterId = isFiltered ? null : grp.groupId)}
										class="min-w-0 flex-1 text-left"
										title="Click to filter agenda by this group"
									>
										<div class="flex flex-wrap items-center gap-1.5">
											<span class="truncate text-sm font-medium">{grp.sessionGroup}</span>
											{#if grp.categoryName}
												<Badge
													variant="outline"
													class="h-4.5 px-1.5 text-[11px] font-normal {color.badgeClass}"
												>
													{grp.categoryName}
												</Badge>
											{/if}
											{#if grp.preferredTime}
												<Badge
													variant="outline"
													class="h-4.5 px-1.5 font-mono text-[11px] font-normal tabular-nums"
												>
													{grp.preferredTime}
												</Badge>
											{/if}
										</div>
										<div class="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground">
											{#if grp.dueTasks > 0}
												<span class="font-medium text-foreground">{grp.dueTasks} due</span>
												<span class="font-mono tabular-nums">~{grp.totalEstimatedMinutesDue}m</span>
											{:else}
												<span>0 due today</span>
											{/if}
											{#if grp.upcomingSoonRoutines.length > 0}
												<span>· +{grp.upcomingSoonRoutines.length} soon</span>
											{/if}
										</div>
									</button>

									<div class="flex shrink-0 items-center gap-1">
										{#if grp.dueTasks > 0}
											<Button
												size="xs"
												class="bg-emerald-600 text-white hover:bg-emerald-700"
												onclick={() => handleRunGroup(grp.groupId)}
											>
												<Play class="size-3 fill-current" />
												Run
											</Button>
										{/if}
										{#if grp.upcomingSoonRoutines.length > 0}
											<Button
												variant="ghost"
												size="icon-sm"
												class="size-7 text-muted-foreground"
												onclick={() =>
													(expandedGroupIds = {
														...expandedGroupIds,
														[grp.groupId]: !isExpanded
													})}
												aria-label="Toggle upcoming routines"
											>
												<ChevronDown
													class="size-3.5 transition-transform {isExpanded ? 'rotate-180' : ''}"
												/>
											</Button>
										{/if}
									</div>
								</div>

								{#if isExpanded && grp.upcomingSoonRoutines.length > 0}
									<div class="mt-2 space-y-1.5 border-t pt-2">
										<p class="text-[11px] font-medium text-muted-foreground">
											Upcoming soon (pull into today):
										</p>
										{#each grp.upcomingSoonRoutines as up (up.id)}
											<div class="flex items-center justify-between gap-2 text-xs">
												<span class="truncate text-muted-foreground">
													{up.name}
													<span class="opacity-70">
														({up.daysUntilDue === 1 ? 'tomorrow' : `in ${up.daysUntilDue}d`})
													</span>
												</span>
												<form
													method="POST"
													action="?/pullToToday"
													use:enhance={() => {
														const upId = up.id;
														const upName = up.name;
														return async ({ result, update }) => {
															if (result.type === 'success') {
																toastWithUndo(
																	`Pulled "${upName}" into today`,
																	() => postJson(`/api/routines/${upId}/clear-schedule`),
																	{ undoSuccessMessage: `Restored "${upName}" schedule` }
																);
															}
															await update();
														};
													}}
												>
													<input type="hidden" name="id" value={up.id} />
													<Button
														type="submit"
														variant="outline"
														size="xs"
														class="h-6 px-1.5 text-[11px]"
													>
														<CalendarPlus class="size-3" />
														Pull
													</Button>
												</form>
											</div>
										{/each}
									</div>
								{/if}
							</div>
						{/each}
					</div>
				{/if}
			</section>

			{#if data.today.standaloneUpcomingSoonRoutines.length > 0}
				<section class="space-y-2 border-t pt-4">
					<h3 class="text-xs font-medium tracking-wide text-muted-foreground uppercase">
						Upcoming Standalone
					</h3>
					<div class="space-y-1.5">
						{#each data.today.standaloneUpcomingSoonRoutines as up (up.id)}
							<div class="flex items-center justify-between gap-2 text-xs">
								<a href="/routines/{up.id}" class="truncate font-medium hover:underline">
									{up.name}
									<span class="font-normal text-muted-foreground">
										· {up.daysUntilDue === 1 ? 'tomorrow' : `in ${up.daysUntilDue}d`}
									</span>
								</a>
								<form
									method="POST"
									action="?/pullToToday"
									use:enhance={() => {
										const upId = up.id;
										const upName = up.name;
										return async ({ result, update }) => {
											if (result.type === 'success') {
												toastWithUndo(
													`Pulled "${upName}" into today`,
													() => postJson(`/api/routines/${upId}/clear-schedule`),
													{ undoSuccessMessage: `Restored "${upName}" schedule` }
												);
											}
											await update();
										};
									}}
								>
									<input type="hidden" name="id" value={up.id} />
									<Button type="submit" variant="outline" size="xs" class="h-6 px-1.5 text-[11px]">
										<CalendarPlus class="size-3" />
										Pull
									</Button>
								</form>
							</div>
						{/each}
					</div>
				</section>
			{/if}
		</aside>
	</div>
</div>

<!-- Dialog: Complete Routine with actual duration -->
<Dialog.Root
	open={logDurationTarget !== null}
	onOpenChange={(isOpen) => {
		if (!isOpen) logDurationTarget = null;
	}}
>
	<Dialog.Content class="sm:max-w-md">
		<Dialog.Header>
			<Dialog.Title>Complete "{logDurationTarget?.title ?? ''}"</Dialog.Title>
			<Dialog.Description>
				Log how long this routine actually took so your stats and estimates stay accurate.
			</Dialog.Description>
		</Dialog.Header>
		<div class="space-y-3 py-2">
			<div class="space-y-1.5">
				<Label for="log-dur-min">Actual duration (minutes)</Label>
				<Input id="log-dur-min" type="number" min={1} max={720} bind:value={logDurationMinutes} />
			</div>
			<div class="space-y-1.5">
				<Label for="log-dur-notes">Notes ({m.common_optional()})</Label>
				<Input
					id="log-dur-notes"
					maxlength={300}
					placeholder="Optional note..."
					bind:value={logDurationNotes}
				/>
			</div>
		</div>
		<Dialog.Footer>
			<Button type="button" variant="ghost" onclick={() => (logDurationTarget = null)}>
				{m.common_cancel()}
			</Button>
			<Button type="button" onclick={submitLogDuration}>Complete &amp; Log</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>

<!-- Dialog: Change time today -->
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
				Move this item to another time today, or clear the time to make it flexible.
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

<!-- Dialog: Postpone until date -->
<Dialog.Root
	open={postponeDateTarget !== null}
	onOpenChange={(isOpen) => {
		if (!isOpen) postponeDateTarget = null;
	}}
>
	<Dialog.Content class="sm:max-w-md">
		<Dialog.Header>
			<Dialog.Title>Postpone "{postponeDateTarget?.title ?? ''}"</Dialog.Title>
			<Dialog.Description>Choose the date when this item should next appear.</Dialog.Description>
		</Dialog.Header>
		<div class="space-y-2 py-2">
			<Label>Target date</Label>
			<DatePicker bind:value={postponeDateValue} placeholder="Pick a date..." class="w-full" />
		</div>
		<Dialog.Footer>
			<Button type="button" variant="ghost" onclick={() => (postponeDateTarget = null)}>
				{m.common_cancel()}
			</Button>
			<Button
				type="button"
				disabled={!postponeDateTarget || !postponeDateValue}
				onclick={() => {
					if (postponeDateTarget && postponeDateValue) {
						rescheduleItemToDate(postponeDateTarget, postponeDateValue, postponeDateValue);
					}
				}}
			>
				Save date
			</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>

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

<SleepLogDialog
	bind:open={sleepDialogOpen}
	dateStr={data.today.todayStr}
	defaultBedTime={data.today.schedule.bedTime}
	defaultWakeTime={data.today.schedule.wakeTime}
	existing={data.today.sleep.todayLog}
	onClose={() => (sleepDialogOpen = false)}
/>

<ScheduleSettingsDialog
	bind:open={scheduleDialogOpen}
	currentWakeTime={data.today.schedule.wakeTime}
	currentBedTime={data.today.schedule.bedTime}
	currentSleepTargetMinutes={data.today.schedule.sleepTargetMinutes}
	onClose={() => (scheduleDialogOpen = false)}
/>
