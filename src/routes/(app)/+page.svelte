<script lang="ts">
	import { enhance } from '$app/forms';
	import { goto, invalidateAll } from '$app/navigation';
	import Play from '@lucide/svelte/icons/play';
	import Square from '@lucide/svelte/icons/square';
	import CalendarDays from '@lucide/svelte/icons/calendar-days';
	import BarChart3 from '@lucide/svelte/icons/bar-chart-3';
	import Clock from '@lucide/svelte/icons/clock';
	import CheckCircle2 from '@lucide/svelte/icons/check-circle-2';
	import Check from '@lucide/svelte/icons/check';
	import CalendarArrowUp from '@lucide/svelte/icons/calendar-arrow-up';
	import CalendarPlus from '@lucide/svelte/icons/calendar-plus';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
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
	import { Button } from '#lib/components/ui/button/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Checkbox } from '#lib/components/ui/checkbox/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import { Separator } from '#lib/components/ui/separator/index.js';
	import Combobox, { type ComboboxOption } from '#lib/components/shared/Combobox.svelte';
	import DatePicker from '#lib/components/shared/DatePicker.svelte';
	import DailyBudgetCard from '#lib/components/dashboard/DailyBudgetCard.svelte';
	import ActiveSessionsStrip from '#lib/components/dashboard/ActiveSessionsStrip.svelte';
	import RoutineSessionGroup from '#lib/components/routines/RoutineSessionGroup.svelte';
	import RoutineRow from '#lib/components/routines/RoutineRow.svelte';
	import RoutineTimerDialog from '#lib/components/routines/RoutineTimerDialog.svelte';
	import SessionRunnerDialog from '#lib/components/routines/SessionRunnerDialog.svelte';
	import SleepLogDialog from '#lib/components/sleep/SleepLogDialog.svelte';
	import ScheduleSettingsDialog from '#lib/components/sleep/ScheduleSettingsDialog.svelte';
	import { getCategoryColor } from '#lib/utils/colors.js';
	import {
		FOCUS_LEVELS,
		FOCUS_LEVEL_META,
		getFocusMeta,
		getTimeSlotMeta,
		type FocusLevel
	} from '#lib/utils/focus.js';
	import { formatDuration } from '#lib/utils/duration.js';
	import { postJson, toastWithUndo } from '#lib/utils/toast.js';
	import { timerFlow } from '#lib/stores/timer-flow.svelte.js';
	import type { RoutineSessionSummary, RoutineView } from '#lib/server/services/routine.service.js';
	import type { ActivityTodoView } from '#lib/server/services/todo.service.js';
	import * as m from '#lib/paraglide/messages.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let selectedFocus = $state<'all' | FocusLevel>('all');
	let selectedTagId = $state<string>('all');
	let sleepDialogOpen = $state(false);
	let scheduleDialogOpen = $state(false);
	let timerRoutine = $state<RoutineView | null>(null);
	let timerOpen = $state(false);
	let runnerSession = $state<RoutineSessionSummary | null>(null);
	let runnerOpen = $state(false);
	let completedOpen = $state(false);

	let toggleTodoForm: HTMLFormElement | undefined = $state();
	let toggleTodoId = $state('');
	let toggleTodoTitle = $state('');
	let toggleTodoWasDone = $state(false);

	let postponeTodoForm: HTMLFormElement | undefined = $state();
	let postponeTodoId = $state('');
	let postponeTodoTitle = $state('');
	let postponeTodoPrevDate = $state<string | null>(null);
	let postponeTodoDialogTarget = $state<ActivityTodoView | null>(null);
	let postponeTodoDialogDate = $state('');

	async function rescheduleTodoToDate(todo: ActivityTodoView, targetDate: string) {
		const prevDate = todo.plannedDate;
		const ok = await postJson(`/api/todos/${todo.id}/reschedule`, { plannedDate: targetDate });
		if (ok) {
			postponeTodoDialogTarget = null;
			await invalidateAll();
			toastWithUndo(
				`Scheduled "${todo.title}" for ${targetDate}`,
				() => postJson(`/api/todos/${todo.id}/reschedule`, { plannedDate: prevDate }),
				{ undoSuccessMessage: `Restored schedule for "${todo.title}"` }
			);
		} else {
			toast.error('Could not reschedule todo');
		}
	}

	let togglePlanForm: HTMLFormElement | undefined = $state();
	let togglePlanId = $state('');
	let togglePlanTitle = $state('');
	let togglePlanWasDone = $state(false);

	function triggerToggleTodo(todo: ActivityTodoView) {
		toggleTodoId = todo.id;
		toggleTodoTitle = todo.title;
		toggleTodoWasDone = todo.status === 'DONE';
		queueMicrotask(() => toggleTodoForm?.requestSubmit());
	}

	function triggerPostponeTodo(todo: ActivityTodoView) {
		postponeTodoId = todo.id;
		postponeTodoTitle = todo.title;
		postponeTodoPrevDate = todo.plannedDate;
		queueMicrotask(() => postponeTodoForm?.requestSubmit());
	}

	function triggerTogglePlan(plan: { id: string; title: string; completed: boolean }) {
		togglePlanId = plan.id;
		togglePlanTitle = plan.title;
		togglePlanWasDone = plan.completed;
		queueMicrotask(() => togglePlanForm?.requestSubmit());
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

	let formattedToday = $derived(
		new Intl.DateTimeFormat('en-US', {
			weekday: 'long',
			month: 'long',
			day: 'numeric'
		}).format(new Date(`${data.today.todayStr}T12:00:00Z`))
	);

	let tagFilterOptions = $derived<ComboboxOption[]>([
		{ value: 'all', label: 'All tags' },
		...data.today.tags.map((t) => ({
			value: t.id,
			label: `#${t.name}`,
			dotClass: getCategoryColor(t.color).dotClass,
			keywords: [t.name]
		}))
	]);

	let filteredTimeline = $derived(
		data.today.scheduledTimeline.filter((i) => {
			if (selectedFocus !== 'all' && i.focusLevel !== selectedFocus) return false;
			if (selectedTagId !== 'all' && !i.tagIds.includes(selectedTagId)) return false;
			return true;
		})
	);

	let nextTimelineId = $derived(
		filteredTimeline.find(
			(i) => !i.completed && i.dayOffsetMinutes >= data.today.dayCycle.currentDayOffsetMinutes
		)?.id ??
			filteredTimeline.find((i) => !i.completed)?.id ??
			null
	);

	let openPlannedTodos = $derived.by(() => {
		return data.today.plannedTodos.filter((t) => {
			if (t.status === 'DONE') return false;
			if (selectedFocus !== 'all' && t.focusLevel !== selectedFocus) return false;
			if (selectedTagId !== 'all') {
				const actTags = data.today.activityTagsById[t.activityId] ?? [];
				if (!actTags.some((tag) => tag.id === selectedTagId)) return false;
			}
			return true;
		});
	});

	let filteredRoutineGroups = $derived.by(() => {
		if (selectedFocus === 'all' && selectedTagId === 'all') return data.today.dueSessionGroups;
		const matches = (r: RoutineView) => {
			if (selectedFocus !== 'all' && r.focusLevel !== selectedFocus) return false;
			if (selectedTagId !== 'all' && !r.tags.some((t) => t.id === selectedTagId)) return false;
			return true;
		};
		return data.today.dueSessionGroups
			.map((s) => {
				const dueRoutines = s.dueRoutines.filter(matches);
				const upcomingSoonRoutines = s.upcomingSoonRoutines.filter(matches);
				return {
					...s,
					dueTasks: dueRoutines.length,
					totalEstimatedMinutesDue: dueRoutines.reduce((acc, r) => acc + r.estimatedMinutes, 0),
					dueRoutines,
					upcomingSoonRoutines
				};
			})
			.filter((s) => s.dueTasks > 0);
	});

	let filteredStandaloneDue = $derived(
		data.today.standaloneDueRoutines.filter((r) => {
			if (selectedFocus !== 'all' && r.focusLevel !== selectedFocus) return false;
			if (selectedTagId !== 'all' && !r.tags.some((t) => t.id === selectedTagId)) return false;
			return true;
		})
	);

	let filteredQuickActivities = $derived(
		data.today.quickActivities.filter((a) => {
			if (selectedFocus !== 'all' && a.focusLevel !== selectedFocus) return false;
			if (selectedTagId !== 'all' && !a.tags.some((t) => t.id === selectedTagId)) return false;
			return true;
		})
	);

	let totalCompletedCount = $derived(
		data.today.completedTodosToday.length + data.today.completedRoutinesToday.length
	);
</script>

<svelte:head>
	<title>{m.today_title()} · {m.app_name()}</title>
</svelte:head>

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
	bind:this={postponeTodoForm}
	method="POST"
	action="?/postponeTodo"
	class="hidden"
	use:enhance={() => {
		const id = postponeTodoId;
		const title = postponeTodoTitle;
		const prevDate = postponeTodoPrevDate;
		return async ({ result, update }) => {
			if (result.type === 'success') {
				toastWithUndo(
					`Moved "${title}" to tomorrow`,
					() => postJson(`/api/todos/${id}/reschedule`, { plannedDate: prevDate }),
					{ undoSuccessMessage: `Restored "${title}" to today` }
				);
			}
			await update();
		};
	}}
>
	<input type="hidden" name="todoId" value={postponeTodoId} />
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

<div class="space-y-7">
	<div class="flex flex-wrap items-center justify-between gap-3">
		<div>
			<div class="flex flex-wrap items-center gap-2">
				<h1 class="text-2xl font-semibold tracking-tight">{m.today_title()}</h1>
				{#if data.today.dayCycle.isAfterMidnightNow}
					<Badge variant="outline" class="gap-1 font-normal text-muted-foreground">
						<Moon class="size-3 text-indigo-500" />
						Late night · resets {data.today.dayCycle.rolloverHHMM}
					</Badge>
				{/if}
			</div>
			<p class="text-sm text-muted-foreground">{formattedToday}</p>
		</div>
		<div class="flex flex-wrap items-center gap-2">
			<Button href="/stats" variant="outline" size="sm">
				<BarChart3 class="size-4" />
				{m.nav_stats()}
			</Button>
			<Button href="/calendar" variant="outline" size="sm">
				<CalendarDays class="size-4" />
				{m.nav_calendar()}
			</Button>
		</div>
	</div>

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

	<DailyBudgetCard
		budget={data.today.budget}
		wakeTime={data.today.schedule.wakeTime}
		bedTime={data.today.schedule.bedTime}
		onOpenSchedule={() => (scheduleDialogOpen = true)}
		onOpenSleep={() => (sleepDialogOpen = true)}
	/>

	<ActiveSessionsStrip sessions={data.today.activeSessions} />

	<div class="flex flex-wrap items-center justify-between gap-2.5">
		<div class="flex flex-wrap items-center gap-1.5">
			<Button
				size="sm"
				variant={selectedFocus === 'all' ? 'default' : 'outline'}
				onclick={() => (selectedFocus = 'all')}
			>
				{m.common_all()}
			</Button>
			{#each FOCUS_LEVELS as lvl (lvl)}
				<Button
					size="sm"
					variant={selectedFocus === lvl ? 'default' : 'outline'}
					onclick={() => (selectedFocus = lvl)}
					class="gap-1.5"
				>
					<span class="size-2 rounded-full {FOCUS_LEVEL_META[lvl].dotClass}"></span>
					{FOCUS_LEVEL_META[lvl].label}
				</Button>
			{/each}
		</div>

		{#if data.today.tags.length > 0}
			<Combobox
				bind:value={selectedTagId}
				options={tagFilterOptions}
				placeholder="All tags"
				searchPlaceholder="Filter by tag (e.g. train)..."
				class="min-w-44"
				ariaLabel="Filter today by tag"
			/>
		{/if}
	</div>

	<div class="grid gap-8 lg:grid-cols-3">
		<div class="space-y-8 lg:col-span-2">
			{#if filteredTimeline.length > 0}
				<section class="space-y-3">
					<div>
						<h2 class="text-base font-semibold tracking-tight">Scheduled for Today</h2>
						<p class="text-xs text-muted-foreground">Time-anchored routines, todos, and events</p>
					</div>

					<div class="divide-y border-t">
						{#each filteredTimeline as item (item.id)}
							{@const focus = getFocusMeta(item.focusLevel)}
							{@const isNext = item.id === nextTimelineId}
							<div
								class="flex flex-wrap items-center justify-between gap-3 py-3 {item.completed
									? 'opacity-55'
									: ''}"
							>
								<div class="flex min-w-0 flex-1 items-center gap-3">
									<span
										class="w-12 shrink-0 font-mono text-sm font-medium tabular-nums {isNext
											? 'text-foreground'
											: 'text-muted-foreground'}"
									>
										{item.time}
									</span>
									<span class="size-2 shrink-0 rounded-full {focus.dotClass}" title={focus.label}
									></span>
									<div class="min-w-0 flex-1">
										<div class="flex flex-wrap items-center gap-2">
											{#if item.kind === 'ROUTINE' && item.routineId}
												<a
													href="/routines/{item.routineId}"
													class="truncate text-sm font-medium hover:underline {item.completed
														? 'line-through'
														: ''}"
												>
													{item.title}
												</a>
											{:else if item.kind === 'TODO' && item.todoId && item.activityId}
												<a
													href="/activities/{item.activityId}/todos/{item.todoId}"
													class="truncate text-sm font-medium hover:underline {item.completed
														? 'line-through'
														: ''}"
												>
													{item.title}
												</a>
											{:else}
												<span
													class="truncate text-sm font-medium {item.completed
														? 'line-through'
														: ''}"
												>
													{item.title}
												</span>
											{/if}
											{#if item.isAfterMidnight}
												<Badge
													variant="outline"
													class="px-1.5 py-0 text-[11px] font-normal text-muted-foreground"
												>
													After midnight
												</Badge>
											{/if}
											{#if isNext}
												<Badge variant="default">Up next</Badge>
											{/if}
											{#if item.completed}
												<Badge variant="secondary">Done</Badge>
											{/if}
										</div>
										{#if item.subtitle}
											<p class="truncate text-xs text-muted-foreground">{item.subtitle}</p>
										{/if}
									</div>
								</div>

								<div class="flex shrink-0 items-center gap-2">
									{#if item.estimatedMinutes}
										<span class="font-mono text-xs text-muted-foreground tabular-nums">
											~{item.estimatedMinutes}m
										</span>
									{/if}
									{#if !item.completed && item.kind === 'ROUTINE' && item.routineId}
										<form
											method="POST"
											action="?/complete"
											use:enhance={() => {
												const rId = item.routineId!;
												const rTitle = item.title;
												return async ({ result, update }) => {
													if (result.type === 'success') {
														toastWithUndo(
															`Completed "${rTitle}"`,
															() => postJson(`/api/routines/${rId}/undo`),
															{ undoSuccessMessage: `Undid "${rTitle}"` }
														);
													}
													await update();
												};
											}}
										>
											<input type="hidden" name="id" value={item.routineId} />
											<Button type="submit" variant="outline" size="xs">Done</Button>
										</form>
									{:else if !item.completed && item.kind === 'TODO' && item.todoId && item.activityId}
										<Button
											variant="outline"
											size="xs"
											disabled={timerFlow.busy}
											onclick={() =>
												timerFlow.requestStart({
													activityId: item.activityId!,
													activityName: item.subtitle ?? item.title,
													focusLevel: item.focusLevel,
													preselectedTodoId: item.todoId
												})}
										>
											<Play class="size-3" />
											Start
										</Button>
									{:else if !item.completed && item.kind === 'PLAN' && item.planItemId}
										<Button
											variant="outline"
											size="xs"
											onclick={() =>
												triggerTogglePlan({
													id: item.planItemId!,
													title: item.title,
													completed: false
												})}
										>
											Done
										</Button>
									{/if}
								</div>
							</div>
						{/each}
					</div>
				</section>
			{/if}

			{#if openPlannedTodos.length > 0}
				<section class="space-y-3">
					<div class="flex items-center justify-between gap-2">
						<div>
							<h2 class="text-base font-semibold tracking-tight">Planned Project Todos</h2>
							<p class="text-xs text-muted-foreground">Tasks scheduled for today (plus overdue)</p>
						</div>
						<Button href="/activities" variant="ghost" size="sm">Activities</Button>
					</div>

					<div class="divide-y border-t">
						{#each openPlannedTodos as todo (todo.id)}
							{@const focus = getFocusMeta(todo.focusLevel)}
							{@const color = getCategoryColor(todo.categoryColor)}
							{@const isOverdue =
								todo.plannedDate !== null && todo.plannedDate < data.today.todayStr}
							<ContextMenu.Root>
								<ContextMenu.Trigger>
									{#snippet child({ props })}
										<div {...props} class="flex flex-wrap items-center justify-between gap-3 py-3">
											<div class="flex min-w-0 flex-1 items-start gap-2.5">
												<Checkbox
													checked={false}
													onCheckedChange={() => triggerToggleTodo(todo)}
													class="mt-0.5"
												/>
												<div class="min-w-0 flex-1 space-y-1">
													<div class="flex flex-wrap items-center gap-2">
														<span
															class="size-2 shrink-0 rounded-full {focus.dotClass}"
															title={focus.label}
														></span>
														<a
															href="/activities/{todo.activityId}/todos/{todo.id}"
															class="text-sm font-medium hover:underline"
														>
															{todo.title}
														</a>
														{#if isOverdue}
															<Badge
																variant="outline"
																class="border-amber-400/50 bg-amber-500/10 text-amber-700 dark:text-amber-300"
															>
																Overdue
															</Badge>
														{/if}
													</div>

													<div
														class="flex flex-wrap items-center gap-2 text-xs text-muted-foreground"
													>
														<a
															href="/activities/{todo.activityId}"
															class="inline-flex items-center gap-1 hover:text-foreground hover:underline"
														>
															<span class="size-1.5 rounded-full {color.dotClass}"></span>
															{todo.activityName}
														</a>
														{#if todo.estimatedMinutes}
															<span class="font-mono tabular-nums">
																· ~{todo.estimatedMinutes}m
															</span>
														{/if}
														{#if todo.trackedSeconds > 0}
															<span class="font-mono text-foreground tabular-nums">
																· Tracked {formatDuration(todo.trackedSeconds)}
															</span>
														{/if}
														{#if todo.preferredTime}
															<span class="font-mono tabular-nums">· {todo.preferredTime}</span>
														{:else if todo.timeSlot !== 'FLEXIBLE'}
															<span>· {getTimeSlotMeta(todo.timeSlot).label}</span>
														{/if}
													</div>
												</div>
											</div>

											<div class="flex shrink-0 items-center gap-1">
												<Button
													variant="outline"
													size="xs"
													disabled={timerFlow.busy}
													onclick={() =>
														timerFlow.requestStart({
															activityId: todo.activityId,
															activityName: todo.activityName,
															focusLevel: todo.focusLevel,
															preselectedTodoId: todo.id
														})}
												>
													<Play class="size-3" />
													Start
												</Button>
												<DropdownMenu.Root>
													<DropdownMenu.Trigger>
														{#snippet child({ props })}
															<Button
																{...props}
																variant="ghost"
																size="icon-sm"
																class="text-muted-foreground"
																aria-label={m.common_actions()}
															>
																<MoreHorizontal class="size-4" />
															</Button>
														{/snippet}
													</DropdownMenu.Trigger>
													<DropdownMenu.Content align="end">
														<DropdownMenu.Item onclick={() => triggerToggleTodo(todo)}>
															<Check class="size-4 text-emerald-600" />
															Mark done
														</DropdownMenu.Item>
														<DropdownMenu.Item onclick={() => triggerPostponeTodo(todo)}>
															<CalendarArrowUp class="size-4" />
															Postpone to tomorrow
														</DropdownMenu.Item>
														<DropdownMenu.Item
															onclick={() => {
																postponeTodoDialogTarget = todo;
																postponeTodoDialogDate = todo.plannedDate ?? '';
															}}
														>
															<CalendarDays class="size-4" />
															Postpone until date...
														</DropdownMenu.Item>
														<DropdownMenu.Separator />
														<DropdownMenu.Item
															onclick={() =>
																goto(`/activities/${todo.activityId}/todos/${todo.id}`)}
														>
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
									<ContextMenu.Item
										onclick={() =>
											timerFlow.requestStart({
												activityId: todo.activityId,
												activityName: todo.activityName,
												focusLevel: todo.focusLevel,
												preselectedTodoId: todo.id
											})}
									>
										<Play class="size-4" />
										Start Timer
									</ContextMenu.Item>
									<ContextMenu.Item onclick={() => triggerToggleTodo(todo)}>
										<Check class="size-4 text-emerald-600" />
										Mark done
									</ContextMenu.Item>
									<ContextMenu.Separator />
									<ContextMenu.Item onclick={() => triggerPostponeTodo(todo)}>
										<CalendarArrowUp class="size-4" />
										Postpone to tomorrow
									</ContextMenu.Item>
									<ContextMenu.Item
										onclick={() => {
											postponeTodoDialogTarget = todo;
											postponeTodoDialogDate = todo.plannedDate ?? '';
										}}
									>
										<CalendarDays class="size-4" />
										Postpone until date...
									</ContextMenu.Item>
									<ContextMenu.Separator />
									<ContextMenu.Item
										onclick={() => goto(`/activities/${todo.activityId}/todos/${todo.id}`)}
									>
										<ExternalLink class="size-4" />
										Open details
									</ContextMenu.Item>
								</ContextMenu.Content>
							</ContextMenu.Root>
						{/each}
					</div>
				</section>
			{/if}

			<section class="space-y-4">
				<div class="flex items-center justify-between">
					<h2 class="text-base font-semibold tracking-tight">Routines Due Today</h2>
					<Button href="/routines" variant="ghost" size="sm">Manage all</Button>
				</div>

				{#if filteredRoutineGroups.length === 0 && filteredStandaloneDue.length === 0}
					<div
						class="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed py-10 text-center"
					>
						<CheckCircle2 class="size-7 text-emerald-500" />
						<p class="text-sm font-medium">{m.dashboard_today_routines_empty()}</p>
					</div>
				{:else}
					{#each filteredRoutineGroups as summary (summary.groupId)}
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
							onEdit={() => goto('/routines?tab=all')}
						/>
					{/each}

					{#if filteredStandaloneDue.length > 0}
						<div class="space-y-2 pt-1">
							{#if filteredRoutineGroups.length > 0}
								<p class="text-xs font-medium text-muted-foreground">Standalone Routines</p>
							{/if}
							<div class="divide-y border-t">
								{#each filteredStandaloneDue as routine (routine.id)}
									<RoutineRow
										{routine}
										showCategoryBadge={true}
										onOpenTimer={(r) => {
											timerRoutine = r;
											timerOpen = true;
										}}
										onEdit={() => goto('/routines?tab=all')}
									/>
								{/each}
							</div>
						</div>
					{/if}
				{/if}
			</section>

			{#if totalCompletedCount > 0 || data.today.postponedRoutines.length > 0}
				<section class="border-t pt-4">
					<Collapsible.Root bind:open={completedOpen}>
						<Collapsible.Trigger
							class="flex w-full items-center justify-between py-1 text-sm font-medium text-muted-foreground hover:text-foreground"
						>
							<span>
								Completed ({totalCompletedCount}) & Postponed ({data.today.postponedRoutines
									.length})
							</span>
							<ChevronDown
								class="size-4 transition-transform {completedOpen ? 'rotate-180' : ''}"
							/>
						</Collapsible.Trigger>

						<Collapsible.Content class="mt-3 divide-y border-t">
							{#each data.today.completedTodosToday as ct (ct.id)}
								<div class="flex items-center justify-between gap-3 py-2.5 text-sm">
									<div class="flex min-w-0 flex-1 items-center gap-2.5">
										<Checkbox
											checked={true}
											onCheckedChange={() => triggerToggleTodo(ct)}
											aria-label={`Reopen ${ct.title}`}
										/>
										<div class="min-w-0">
											<a
												href="/activities/{ct.activityId}/todos/{ct.id}"
												class="block truncate text-muted-foreground line-through hover:text-foreground hover:underline"
											>
												{ct.title}
											</a>
											<span class="text-xs text-muted-foreground">{ct.activityName}</span>
										</div>
									</div>
									<Badge variant="secondary">Todo</Badge>
								</div>
							{/each}

							{#each data.today.completedRoutinesToday as cr (cr.id)}
								<div
									class="flex items-center justify-between gap-2 py-2.5 text-sm text-muted-foreground"
								>
									<a
										href="/routines/{cr.id}"
										class="truncate line-through hover:text-foreground hover:underline"
									>
										{cr.name}
									</a>
									<div class="flex shrink-0 items-center gap-1.5">
										<Badge variant="secondary">Routine</Badge>
										<Button
											variant="ghost"
											size="xs"
											onclick={() => undoRoutineCompletion(cr.id, cr.name)}
										>
											<Undo2 class="size-3.5" />
											Undo
										</Button>
									</div>
								</div>
							{/each}

							{#each data.today.postponedRoutines as pr (pr.id)}
								<div class="flex items-center justify-between gap-2 py-2.5 text-sm">
									<div class="min-w-0 truncate">
										<a
											href="/routines/{pr.id}"
											class="text-muted-foreground hover:text-foreground hover:underline"
										>
											{pr.name}
										</a>
										<span class="text-xs text-muted-foreground"> · until {pr.nextDueDate}</span>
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
						</Collapsible.Content>
					</Collapsible.Root>
				</section>
			{/if}
		</div>

		<aside class="space-y-6 lg:border-l lg:pl-6">
			{#if data.today.planItems.length > 0}
				<section class="space-y-3">
					<div class="flex items-center justify-between gap-2">
						<h2 class="text-sm font-semibold tracking-tight">Today's Plans</h2>
						<Button href="/calendar" variant="ghost" size="xs">Calendar</Button>
					</div>
					<div class="divide-y border-t">
						{#each data.today.planItems as item (item.id)}
							<div class="flex items-start gap-2.5 py-2.5">
								<Checkbox
									checked={item.completed}
									onCheckedChange={() => triggerTogglePlan(item)}
									class="mt-0.5"
								/>
								<div class="min-w-0 flex-1">
									<p
										class="truncate text-sm font-medium {item.completed
											? 'text-muted-foreground line-through'
											: ''}"
									>
										{item.title}
									</p>
									<div class="flex items-center gap-2 text-xs text-muted-foreground">
										{#if item.startTime}
											<span class="inline-flex items-center gap-1 font-mono tabular-nums">
												<Clock class="size-3" />
												{item.startTime}
											</span>
										{/if}
										{#if item.plannedMinutes}
											<span class="font-mono tabular-nums">
												{formatDuration(item.plannedMinutes * 60)}
											</span>
										{/if}
									</div>
								</div>
							</div>
						{/each}
					</div>
				</section>
			{/if}

			{#if data.today.planItems.length > 0 && filteredQuickActivities.length > 0}
				<Separator />
			{/if}

			{#if filteredQuickActivities.length > 0}
				<section class="space-y-3">
					<div class="flex items-center justify-between gap-2">
						<h2 class="text-sm font-semibold tracking-tight">{m.dashboard_quick_start()}</h2>
						<Button href="/activities" variant="ghost" size="xs">View all</Button>
					</div>
					<div class="space-y-1">
						{#each filteredQuickActivities as act (act.id)}
							{@const focus = getFocusMeta(act.focusLevel)}
							<div
								class="flex items-center justify-between gap-2 rounded-xl px-2 py-1.5 hover:bg-muted/40"
							>
								<div class="min-w-0 flex-1">
									<a
										href="/activities/{act.id}"
										class="flex min-w-0 items-center gap-2 text-sm font-medium hover:underline"
									>
										<span class="size-2 shrink-0 rounded-full {focus.dotClass}" title={focus.label}
										></span>
										<span class="truncate">{act.name}</span>
									</a>
									{#if act.tags.length > 0}
										<div class="mt-0.5 flex flex-wrap gap-1.5 pl-4 text-xs text-muted-foreground">
											{#each act.tags as tag (tag.id)}
												<span class="inline-flex items-center gap-0.5">
													<Hash class="size-2.5 opacity-70" />{tag.name}
												</span>
											{/each}
										</div>
									{/if}
								</div>
								{#if act.isRunning}
									<Button
										size="xs"
										variant="destructive"
										disabled={timerFlow.busy}
										onclick={() => timerFlow.requestStopByActivityId(act.id, act.name)}
									>
										<Square class="size-3 fill-current" />
										{m.activities_stop()}
									</Button>
								{:else}
									<Button
										size="xs"
										variant="outline"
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
										{m.activities_start()}
									</Button>
								{/if}
							</div>
						{/each}
					</div>
				</section>
			{/if}
		</aside>
	</div>
</div>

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

<Dialog.Root
	open={postponeTodoDialogTarget !== null}
	onOpenChange={(isOpen) => {
		if (!isOpen) postponeTodoDialogTarget = null;
	}}
>
	<Dialog.Content class="sm:max-w-md">
		<Dialog.Header>
			<Dialog.Title>Reschedule "{postponeTodoDialogTarget?.title ?? ''}"</Dialog.Title>
			<Dialog.Description>Choose the planned date for this todo.</Dialog.Description>
		</Dialog.Header>
		<div class="space-y-2 py-2">
			<Label>Planned date</Label>
			<DatePicker bind:value={postponeTodoDialogDate} placeholder="Pick a date..." class="w-full" />
		</div>
		<Dialog.Footer>
			<Button type="button" variant="ghost" onclick={() => (postponeTodoDialogTarget = null)}>
				{m.common_cancel()}
			</Button>
			<Button
				type="button"
				disabled={!postponeTodoDialogTarget || !postponeTodoDialogDate}
				onclick={() => {
					if (postponeTodoDialogTarget && postponeTodoDialogDate) {
						rescheduleTodoToDate(postponeTodoDialogTarget, postponeTodoDialogDate);
					}
				}}
			>
				Save date
			</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>
