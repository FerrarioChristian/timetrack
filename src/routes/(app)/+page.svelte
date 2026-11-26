<script lang="ts">
	import { enhance } from '$app/forms';
	import { goto } from '$app/navigation';
	import Play from '@lucide/svelte/icons/play';
	import Square from '@lucide/svelte/icons/square';
	import CalendarDays from '@lucide/svelte/icons/calendar-days';
	import BarChart3 from '@lucide/svelte/icons/bar-chart-3';
	import Clock from '@lucide/svelte/icons/clock';
	import CheckCircle2 from '@lucide/svelte/icons/check-circle-2';
	import CalendarArrowUp from '@lucide/svelte/icons/calendar-arrow-up';
	import CalendarPlus from '@lucide/svelte/icons/calendar-plus';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import { toast } from 'svelte-sonner';
	import * as Card from '#lib/components/ui/card/index.js';
	import * as Collapsible from '#lib/components/ui/collapsible/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Checkbox } from '#lib/components/ui/checkbox/index.js';
	import DailyBudgetCard from '#lib/components/dashboard/DailyBudgetCard.svelte';
	import SleepWidget from '#lib/components/dashboard/SleepWidget.svelte';
	import ActiveSessionsStrip from '#lib/components/dashboard/ActiveSessionsStrip.svelte';
	import RoutineSessionGroup from '#lib/components/routines/RoutineSessionGroup.svelte';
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
	import { timerFlow } from '#lib/stores/timer-flow.svelte.js';
	import type { RoutineSessionSummary, RoutineView } from '#lib/server/services/routine.service.js';
	import * as m from '#lib/paraglide/messages.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let selectedFocus = $state<'all' | FocusLevel>('all');
	let sleepDialogOpen = $state(false);
	let scheduleDialogOpen = $state(false);
	let timerRoutine = $state<RoutineView | null>(null);
	let timerOpen = $state(false);
	let runnerSession = $state<RoutineSessionSummary | null>(null);
	let runnerOpen = $state(false);
	let completedOpen = $state(false);

	let toggleTodoForm: HTMLFormElement | undefined = $state();
	let toggleTodoId = $state('');
	let postponeTodoForm: HTMLFormElement | undefined = $state();
	let postponeTodoId = $state('');
	let togglePlanForm: HTMLFormElement | undefined = $state();
	let togglePlanId = $state('');

	function triggerToggleTodo(id: string) {
		toggleTodoId = id;
		queueMicrotask(() => toggleTodoForm?.requestSubmit());
	}

	function triggerPostponeTodo(id: string) {
		postponeTodoId = id;
		queueMicrotask(() => postponeTodoForm?.requestSubmit());
	}

	function triggerTogglePlan(id: string) {
		togglePlanId = id;
		queueMicrotask(() => togglePlanForm?.requestSubmit());
	}

	let formattedToday = $derived(
		new Intl.DateTimeFormat('en-US', {
			weekday: 'long',
			month: 'long',
			day: 'numeric'
		}).format(new Date(`${data.today.todayStr}T12:00:00Z`))
	);

	let filteredTimeline = $derived(
		selectedFocus === 'all'
			? data.today.scheduledTimeline
			: data.today.scheduledTimeline.filter((i) => i.focusLevel === selectedFocus)
	);

	let nextTimelineId = $derived(
		filteredTimeline.find((i) => !i.completed && i.time >= data.today.currentTimeHHMM)?.id ??
			filteredTimeline.find((i) => !i.completed)?.id ??
			null
	);

	let filteredTodos = $derived(
		selectedFocus === 'all'
			? data.today.plannedTodos
			: data.today.plannedTodos.filter((t) => t.focusLevel === selectedFocus)
	);

	let filteredRoutineGroups = $derived.by(() => {
		if (selectedFocus === 'all') return data.today.dueSessionGroups;
		return data.today.dueSessionGroups
			.map((s) => {
				const dueRoutines = s.dueRoutines.filter((r) => r.focusLevel === selectedFocus);
				const upcomingSoonRoutines = s.upcomingSoonRoutines.filter(
					(r) => r.focusLevel === selectedFocus
				);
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
		return async ({ update }) => {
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
		return async ({ result, update }) => {
			if (result.type === 'success') toast.success('Todo moved to tomorrow');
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
		return async ({ update }) => {
			await update();
		};
	}}
>
	<input type="hidden" name="id" value={togglePlanId} />
</form>

<div class="space-y-6">
	<div class="flex flex-wrap items-center justify-between gap-3">
		<div>
			<h1 class="text-2xl font-semibold tracking-tight">{m.today_title()}</h1>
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

	<DailyBudgetCard
		budget={data.today.budget}
		wakeTime={data.today.schedule.wakeTime}
		bedTime={data.today.schedule.bedTime}
		onOpenSchedule={() => (scheduleDialogOpen = true)}
		onOpenSleep={() => (sleepDialogOpen = true)}
	/>

	<ActiveSessionsStrip sessions={data.today.activeSessions} />

	<div class="flex flex-wrap items-center justify-between gap-2">
		<p class="text-sm font-medium text-muted-foreground">Filter today by concentration:</p>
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
	</div>

	<div class="grid gap-6 lg:grid-cols-3">
		<div class="space-y-6 lg:col-span-2">
			{#if filteredTimeline.length > 0}
				<Card.Root>
					<Card.Header class="pb-3">
						<Card.Title class="text-base">Scheduled for Today</Card.Title>
						<Card.Description>Time-anchored routines, todos, and events</Card.Description>
					</Card.Header>
					<Card.Content class="divide-y">
						{#each filteredTimeline as item (item.id)}
							{@const focus = getFocusMeta(item.focusLevel)}
							{@const isNext = item.id === nextTimelineId}
							<div
								class="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0 {item.completed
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
											<span
												class="truncate text-sm font-medium {item.completed ? 'line-through' : ''}"
											>
												{item.title}
											</span>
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
										<form method="POST" action="?/complete" use:enhance>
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
											onclick={() => triggerTogglePlan(item.planItemId!)}
										>
											Done
										</Button>
									{/if}
								</div>
							</div>
						{/each}
					</Card.Content>
				</Card.Root>
			{/if}

			{#if filteredTodos.length > 0}
				<Card.Root>
					<Card.Header class="flex flex-row items-center justify-between pb-3">
						<div>
							<Card.Title class="text-base">Planned Project Todos</Card.Title>
							<Card.Description>Tasks scheduled for today (plus overdue)</Card.Description>
						</div>
						<Button href="/activities" variant="ghost" size="sm">Activities</Button>
					</Card.Header>
					<Card.Content class="divide-y">
						{#each filteredTodos as todo (todo.id)}
							{@const focus = getFocusMeta(todo.focusLevel)}
							{@const color = getCategoryColor(todo.categoryColor)}
							{@const isOverdue =
								todo.status !== 'DONE' &&
								todo.plannedDate !== null &&
								todo.plannedDate < data.today.todayStr}
							<div
								class="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
							>
								<div class="flex min-w-0 flex-1 items-start gap-2.5">
									<Checkbox
										checked={todo.status === 'DONE'}
										onCheckedChange={() => triggerToggleTodo(todo.id)}
										class="mt-0.5"
									/>
									<div class="min-w-0 flex-1 space-y-1">
										<div class="flex flex-wrap items-center gap-2">
											<span
												class="size-2 shrink-0 rounded-full {focus.dotClass}"
												title={focus.label}
											></span>
											<span
												class="text-sm font-medium {todo.status === 'DONE'
													? 'text-muted-foreground line-through'
													: ''}"
											>
												{todo.title}
											</span>
											{#if isOverdue}
												<Badge
													variant="outline"
													class="border-amber-400/50 bg-amber-500/10 text-amber-700 dark:text-amber-300"
												>
													Overdue
												</Badge>
											{/if}
										</div>

										<div class="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
											<a
												href="/activities/{todo.activityId}"
												class="inline-flex items-center gap-1 hover:text-foreground hover:underline"
											>
												<span class="size-1.5 rounded-full {color.dotClass}"></span>
												{todo.activityName}
											</a>
											{#if todo.estimatedMinutes}
												<span class="font-mono tabular-nums">· ~{todo.estimatedMinutes}m</span>
											{/if}
											{#if todo.trackedSeconds > 0}
												<span class="font-mono text-foreground tabular-nums">
													· Tracked {formatDuration(todo.trackedSeconds)}
												</span>
											{/if}
											{#if todo.timeSlot !== 'FLEXIBLE'}
												<span>· {getTimeSlotMeta(todo.timeSlot).label}</span>
											{/if}
										</div>
									</div>
								</div>

								{#if todo.status !== 'DONE'}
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
										<Button
											variant="ghost"
											size="icon-sm"
											class="text-muted-foreground"
											onclick={() => triggerPostponeTodo(todo.id)}
											title="Move to tomorrow"
										>
											<CalendarArrowUp class="size-4" />
										</Button>
									</div>
								{/if}
							</div>
						{/each}
					</Card.Content>
				</Card.Root>
			{/if}

			<div class="space-y-4">
				<div class="flex items-center justify-between">
					<h2 class="text-base font-semibold tracking-tight">Routines Due Today</h2>
					<Button href="/routines" variant="ghost" size="sm">Manage all</Button>
				</div>

				{#if filteredRoutineGroups.length === 0}
					<Card.Root class="border-dashed">
						<Card.Content class="flex flex-col items-center justify-center gap-2 py-10 text-center">
							<CheckCircle2 class="size-7 text-emerald-500" />
							<p class="text-sm font-medium">{m.dashboard_today_routines_empty()}</p>
						</Card.Content>
					</Card.Root>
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
				{/if}
			</div>

			{#if data.today.completedRoutinesToday.length > 0 || data.today.postponedRoutines.length > 0}
				<Card.Root size="sm">
					<Collapsible.Root bind:open={completedOpen}>
						<Card.Header class="pb-0">
							<Collapsible.Trigger
								class="flex w-full items-center justify-between text-sm font-medium text-muted-foreground hover:text-foreground"
							>
								<span>
									Completed ({data.today.completedRoutinesToday.length}) & Postponed ({data.today
										.postponedRoutines.length})
								</span>
								<ChevronDown
									class="size-4 transition-transform {completedOpen ? 'rotate-180' : ''}"
								/>
							</Collapsible.Trigger>
						</Card.Header>
						<Collapsible.Content>
							<Card.Content class="space-y-2 pt-3">
								{#each data.today.completedRoutinesToday as cr (cr.id)}
									<div
										class="flex items-center justify-between gap-2 text-sm text-muted-foreground"
									>
										<span class="truncate line-through">{cr.name}</span>
										<Badge variant="secondary">Done</Badge>
									</div>
								{/each}
								{#each data.today.postponedRoutines as pr (pr.id)}
									<div class="flex items-center justify-between gap-2 text-sm">
										<span class="truncate text-muted-foreground">
											{pr.name} · until {pr.nextDueDate}
										</span>
										<form method="POST" action="?/pullToToday" use:enhance>
											<input type="hidden" name="id" value={pr.id} />
											<Button type="submit" variant="outline" size="xs">
												<CalendarPlus class="size-3.5" />
												{m.routines_pull_today()}
											</Button>
										</form>
									</div>
								{/each}
							</Card.Content>
						</Collapsible.Content>
					</Collapsible.Root>
				</Card.Root>
			{/if}
		</div>

		<div class="space-y-6">
			<SleepWidget
				sleep={data.today.sleep}
				sleepTargetMinutes={data.today.schedule.sleepTargetMinutes}
				wakeTime={data.today.schedule.wakeTime}
				bedTime={data.today.schedule.bedTime}
				onLogSleep={() => (sleepDialogOpen = true)}
				onEditSchedule={() => (scheduleDialogOpen = true)}
			/>

			{#if data.today.planItems.length > 0}
				<Card.Root>
					<Card.Header class="flex flex-row items-center justify-between pb-2">
						<Card.Title class="text-base">Today's Plans</Card.Title>
						<Button href="/calendar" variant="ghost" size="xs">Calendar</Button>
					</Card.Header>
					<Card.Content class="divide-y">
						{#each data.today.planItems as item (item.id)}
							<div class="flex items-start gap-2.5 py-2.5 first:pt-0 last:pb-0">
								<Checkbox
									checked={item.completed}
									onCheckedChange={() => triggerTogglePlan(item.id)}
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
					</Card.Content>
				</Card.Root>
			{/if}

			{#if data.today.quickActivities.length > 0}
				<Card.Root>
					<Card.Header class="flex flex-row items-center justify-between pb-2">
						<Card.Title class="text-base">{m.dashboard_quick_start()}</Card.Title>
						<Button href="/activities" variant="ghost" size="xs">View all</Button>
					</Card.Header>
					<Card.Content class="space-y-1.5">
						{#each data.today.quickActivities as act (act.id)}
							{@const focus = getFocusMeta(act.focusLevel)}
							<div
								class="flex items-center justify-between gap-2 rounded-xl px-2 py-1.5 hover:bg-muted/40"
							>
								<a
									href="/activities/{act.id}"
									class="flex min-w-0 flex-1 items-center gap-2 text-sm font-medium hover:underline"
								>
									<span class="size-2 shrink-0 rounded-full {focus.dotClass}" title={focus.label}
									></span>
									<span class="truncate">{act.name}</span>
								</a>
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
					</Card.Content>
				</Card.Root>
			{/if}
		</div>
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
