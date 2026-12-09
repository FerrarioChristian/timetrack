<script lang="ts">
	import { enhance } from '$app/forms';
	import Check from '@lucide/svelte/icons/check';
	import Timer from '@lucide/svelte/icons/timer';
	import Pencil from '@lucide/svelte/icons/pencil';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import Undo2 from '@lucide/svelte/icons/undo-2';
	import CalendarArrowUp from '@lucide/svelte/icons/calendar-arrow-up';
	import CalendarDays from '@lucide/svelte/icons/calendar-days';
	import FastForward from '@lucide/svelte/icons/fast-forward';
	import CalendarPlus from '@lucide/svelte/icons/calendar-plus';
	import MoreHorizontal from '@lucide/svelte/icons/more-horizontal';
	import Link2 from '@lucide/svelte/icons/link-2';
	import SlidersHorizontal from '@lucide/svelte/icons/sliders-horizontal';
	import Hash from '@lucide/svelte/icons/hash';
	import { toast } from 'svelte-sonner';
	import * as Table from '#lib/components/ui/table/index.js';
	import * as AlertDialog from '#lib/components/ui/alert-dialog/index.js';
	import * as DropdownMenu from '#lib/components/ui/dropdown-menu/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Separator } from '#lib/components/ui/separator/index.js';
	import DatePromptDialog from '#lib/components/shared/DatePromptDialog.svelte';
	import RoutineFormDialog from '#lib/components/routines/RoutineFormDialog.svelte';
	import ShortcutHint from '#lib/components/shared/ShortcutHint.svelte';
	import { useShortcuts } from '#lib/stores/commands.svelte.js';
	import { getCategoryColor } from '#lib/utils/colors.js';
	import { getFocusMeta, getTimeSlotMeta } from '#lib/utils/focus.js';
	import { formatDeltaSeconds, formatDuration } from '#lib/utils/duration.js';
	import { postJson, toastWithUndo } from '#lib/utils/toast.js';
	import { routineTimer } from '#lib/stores/routine-timer.svelte.js';
	import * as m from '#lib/paraglide/messages.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let editOpen = $state(false);
	let deleteOpen = $state(false);
	let postponeDialogOpen = $state(false);
	let postponeUntilDate = $state('');

	let postponeForm: HTMLFormElement | undefined = $state();
	let skipForm: HTMLFormElement | undefined = $state();
	let pullForm: HTMLFormElement | undefined = $state();
	let undoForm: HTMLFormElement | undefined = $state();
	let completeForm: HTMLFormElement | undefined = $state();

	useShortcuts({
		'workspace.timer': () => {
			void routineTimer.startDirect(routine, 'stopwatch');
		},
		'routines.openTimer': () => {
			routineTimer.openForRoutine(routine);
		},
		'workspace.countdown': () => {
			void routineTimer.startDirect(routine, 'countdown');
		},
		'routines.complete': () => {
			completeForm?.requestSubmit();
		},
		'workspace.edit': {
			run: () => {
				editOpen = true;
			},
			label: () => m.routines_edit()
		},
		'routines.postpone': {
			run: () => submitPostpone(''),
			when: () => routine.isDueOrOverdue
		}
	});

	function submitPostpone(untilDate = '') {
		postponeUntilDate = untilDate;
		queueMicrotask(() => postponeForm?.requestSubmit());
	}

	let routine = $derived(data.detail.routine);
	let stats = $derived(data.detail.stats);
	let color = $derived(getCategoryColor(routine.categoryColor));
	let focus = $derived(getFocusMeta(routine.focusLevel));
	let slotMeta = $derived(getTimeSlotMeta(routine.timeSlot));

	let suggestedCalibrationMin = $derived(
		stats.averageDurationMinutes !== null
			? Math.max(1, Math.round(stats.averageDurationMinutes))
			: null
	);

	function formatDateTime(iso: string): string {
		return new Intl.DateTimeFormat('en-GB', {
			day: '2-digit',
			month: 'short',
			year: 'numeric',
			hour: '2-digit',
			minute: '2-digit',
			hour12: false
		}).format(new Date(iso));
	}

	let lastDoneLabel = $derived.by(() => {
		if (stats.lastCompletedDaysAgo === null) return 'Never';
		if (stats.lastCompletedDaysAgo === 0) return 'Today';
		if (stats.lastCompletedDaysAgo === 1) return 'Yesterday';
		return `${stats.lastCompletedDaysAgo}d ago`;
	});
</script>

<svelte:head>
	<title>{routine.name} · {m.routines_title()} · {m.app_name()}</title>
</svelte:head>

<form
	bind:this={postponeForm}
	method="POST"
	action="?/postpone"
	class="hidden"
	use:enhance={() => {
		const routineId = routine.id;
		const routineName = routine.name;
		const targetDate = postponeUntilDate;
		return async ({ result, update }) => {
			if (result.type === 'success') {
				postponeDialogOpen = false;
				toastWithUndo(
					targetDate
						? `Postponed "${routineName}" until ${targetDate}`
						: `Postponed "${routineName}" to tomorrow`,
					() => postJson(`/api/routines/${routineId}/clear-schedule`),
					{ undoSuccessMessage: `Restored "${routineName}" to today` }
				);
			}
			await update();
		};
	}}
>
	{#if postponeUntilDate}
		<input type="hidden" name="untilDate" value={postponeUntilDate} />
	{/if}
</form>

<form
	bind:this={skipForm}
	method="POST"
	action="?/skip"
	class="hidden"
	use:enhance={() => {
		const routineId = routine.id;
		const routineName = routine.name;
		return async ({ result, update }) => {
			if (result.type === 'success') {
				toastWithUndo(
					`Skipped occurrence of "${routineName}"`,
					() => postJson(`/api/routines/${routineId}/clear-schedule`),
					{ undoSuccessMessage: `Restored "${routineName}"` }
				);
			}
			await update();
		};
	}}
></form>

<form
	bind:this={pullForm}
	method="POST"
	action="?/pullToToday"
	class="hidden"
	use:enhance={() => {
		const routineId = routine.id;
		const routineName = routine.name;
		return async ({ result, update }) => {
			if (result.type === 'success') {
				toastWithUndo(
					`Pulled "${routineName}" to today`,
					() => postJson(`/api/routines/${routineId}/clear-schedule`),
					{ undoSuccessMessage: `Restored original schedule for "${routineName}"` }
				);
			}
			await update();
		};
	}}
></form>

<form
	bind:this={undoForm}
	method="POST"
	action="?/undo"
	class="hidden"
	use:enhance={() => {
		return async ({ result, update }) => {
			if (result.type === 'success') toast(`Undid last completion of "${routine.name}"`);
			await update();
		};
	}}
></form>

<div class="space-y-8">
	<div class="flex flex-wrap items-start justify-between gap-4">
		<div class="space-y-2">
			<div class="flex flex-wrap items-center gap-2">
				<h1 class="text-2xl font-semibold tracking-tight">{routine.name}</h1>
				{#if routine.groups.length > 0}
					{#each routine.groups as grp (grp.id)}
						<Badge variant="secondary">{grp.name}</Badge>
					{/each}
				{:else}
					<Badge variant="outline" class="font-normal text-muted-foreground">Standalone</Badge>
				{/if}
				{#if routine.categoryName}
					<Badge variant="outline" class="gap-1.5 font-normal {color.badgeClass}">
						<span class="size-1.5 rounded-full {color.dotClass}"></span>
						{routine.categoryName}
					</Badge>
				{/if}
				<Badge variant="outline" class="gap-1.5 font-normal {focus.badgeClass}">
					<span class="size-1.5 rounded-full {focus.dotClass}"></span>
					{focus.label}
				</Badge>
				{#each routine.tags as tag (tag.id)}
					<Badge
						variant="outline"
						class="gap-1 font-normal {getCategoryColor(tag.color).badgeClass}"
					>
						<Hash class="size-3 opacity-70" />
						{tag.name}
					</Badge>
				{/each}
			</div>

			{#if routine.description}
				<p class="max-w-2xl text-sm text-muted-foreground">{routine.description}</p>
			{/if}

			<div class="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
				<span>{routine.recurrenceLabel}</span>
				<span>·</span>
				<span class="font-mono tabular-nums">Est. ~{routine.estimatedMinutes}m</span>
				{#if routine.preferredTime}
					<span>·</span>
					<span class="font-mono tabular-nums">{routine.preferredTime}</span>
				{:else if routine.timeSlot !== 'FLEXIBLE'}
					<span>·</span>
					<span>{slotMeta.label}</span>
				{/if}
				{#if routine.activityId && routine.activityName}
					<span>·</span>
					<a
						href="/activities/{routine.activityId}"
						class="inline-flex items-center gap-1 text-blue-600 hover:underline dark:text-blue-400"
					>
						<Link2 class="size-3.5" />
						{routine.activityName}
					</a>
				{/if}
			</div>
		</div>

		<div class="flex shrink-0 items-center gap-2">
			<form
				bind:this={completeForm}
				method="POST"
				action="?/complete"
				use:enhance={() => {
					const routineId = routine.id;
					const routineName = routine.name;
					return async ({ result, update }) => {
						if (result.type === 'success') {
							toastWithUndo(
								`Completed "${routineName}"`,
								() => postJson(`/api/routines/${routineId}/undo`),
								{ undoSuccessMessage: `Undid completion of "${routineName}"` }
							);
						}
						await update();
					};
				}}
			>
				<Button type="submit" size="sm" class="bg-emerald-600 text-white hover:bg-emerald-700">
					<Check class="size-4" />
					{m.routines_quick_complete()}
				</Button>
			</form>

			<Button
				variant={routineTimer.isTracking(routine.id) ? 'default' : 'outline'}
				size="sm"
				class={routineTimer.isTracking(routine.id)
					? 'bg-emerald-600 text-white hover:bg-emerald-700'
					: ''}
				onclick={() => routineTimer.openForRoutine(routine)}
			>
				<Timer class="size-4" />
				{routineTimer.isTracking(routine.id) ? 'Active timer' : m.routines_timer()}
			</Button>

			<DropdownMenu.Root>
				<DropdownMenu.Trigger>
					{#snippet child({ props })}
						<Button {...props} variant="outline" size="icon-sm" aria-label={m.common_actions()}>
							<MoreHorizontal class="size-4" />
						</Button>
					{/snippet}
				</DropdownMenu.Trigger>
				<DropdownMenu.Content align="end">
					{#if routine.isDueOrOverdue}
						<DropdownMenu.Item onclick={() => submitPostpone('')}>
							<CalendarArrowUp class="size-4" />
							{m.routines_postpone_tomorrow()}
							<DropdownMenu.Shortcut>
								<ShortcutHint id="routines.postpone" variant="menu" />
							</DropdownMenu.Shortcut>
						</DropdownMenu.Item>
						<DropdownMenu.Item
							onclick={() => {
								postponeUntilDate = '';
								postponeDialogOpen = true;
							}}
						>
							<CalendarDays class="size-4" />
							Postpone until date...
						</DropdownMenu.Item>
						<DropdownMenu.Item onclick={() => skipForm?.requestSubmit()}>
							<FastForward class="size-4" />
							{m.routines_skip_occurrence()}
						</DropdownMenu.Item>
					{:else if routine.status !== 'COMPLETED_TODAY'}
						<DropdownMenu.Item onclick={() => pullForm?.requestSubmit()}>
							<CalendarPlus class="size-4" />
							{m.routines_pull_today()}
						</DropdownMenu.Item>
					{/if}
					{#if routine.lastCompletedDate}
						<DropdownMenu.Item onclick={() => undoForm?.requestSubmit()}>
							<Undo2 class="size-4" />
							{m.routines_undo_last()}
						</DropdownMenu.Item>
					{/if}
					<DropdownMenu.Separator />
					<DropdownMenu.Item onclick={() => (editOpen = true)}>
						<Pencil class="size-4" />
						{m.common_edit()}
						<DropdownMenu.Shortcut>
							<ShortcutHint id="workspace.edit" variant="menu" />
						</DropdownMenu.Shortcut>
					</DropdownMenu.Item>
					<DropdownMenu.Item variant="destructive" onclick={() => (deleteOpen = true)}>
						<Trash2 class="size-4" />
						{m.common_delete()}
					</DropdownMenu.Item>
				</DropdownMenu.Content>
			</DropdownMenu.Root>
		</div>
	</div>

	<DatePromptDialog
		open={postponeDialogOpen}
		title={`Postpone "${routine.name}"`}
		description="Choose the date when this routine should next become due. Once completed on that day, its cycle will continue from there."
		label="Next due date"
		bind:value={postponeUntilDate}
		onSubmit={() => submitPostpone(postponeUntilDate)}
		onClose={() => (postponeDialogOpen = false)}
	/>

	<!-- Clean flat stat bar (no excessive card boxing) -->
	<div class="grid grid-cols-2 gap-6 border-y py-5 sm:grid-cols-5">
		<div>
			<p class="text-xs text-muted-foreground">Last Completed</p>
			<p class="mt-1 font-mono text-xl font-semibold tabular-nums">{lastDoneLabel}</p>
			<p class="text-xs text-muted-foreground">{routine.lastCompletedDate ?? '—'}</p>
		</div>

		<div>
			<p class="text-xs text-muted-foreground">Next Due</p>
			<p class="mt-1 font-mono text-xl font-semibold tabular-nums">{routine.nextDueDate}</p>
			<p class="text-xs text-muted-foreground">
				{#if routine.status === 'OVERDUE'}
					{m.routines_status_overdue({ days: String(routine.daysOverdue) })}
				{:else if routine.status === 'DUE_TODAY'}
					{m.routines_status_due_today()}
				{:else if routine.status === 'COMPLETED_TODAY'}
					{m.routines_status_completed_today()}
				{:else if routine.status === 'POSTPONED'}
					{m.routines_postponed()}
				{:else}
					{m.routines_status_upcoming({ days: String(routine.daysUntilDue) })}
				{/if}
			</p>
		</div>

		<div>
			<p class="text-xs text-muted-foreground">Avg Actual Time</p>
			<p class="mt-1 font-mono text-xl font-semibold tabular-nums">
				{stats.averageDurationMinutes !== null ? `${stats.averageDurationMinutes}m` : '—'}
			</p>
			{#if suggestedCalibrationMin !== null && suggestedCalibrationMin !== routine.estimatedMinutes}
				<form
					method="POST"
					action="?/calibrate"
					class="mt-1"
					use:enhance={() => {
						return async ({ result, update }) => {
							if (result.type === 'success') {
								toast(`Updated estimate to ${suggestedCalibrationMin}m`);
							}
							await update();
						};
					}}
				>
					<input type="hidden" name="estimatedMinutes" value={suggestedCalibrationMin} />
					<Button type="submit" variant="outline" size="xs">
						<SlidersHorizontal class="size-3" />
						Set {suggestedCalibrationMin}m
					</Button>
				</form>
			{:else}
				<p class="text-xs text-muted-foreground">vs {routine.estimatedMinutes}m est.</p>
			{/if}
		</div>

		<div>
			<p class="text-xs text-muted-foreground">On-Time Rate</p>
			<p
				class="mt-1 font-mono text-xl font-semibold text-emerald-600 tabular-nums dark:text-emerald-400"
			>
				{stats.onTimeRatePercent}%
			</p>
			<p class="text-xs text-muted-foreground">{stats.totalCompletions} logged</p>
		</div>

		<div>
			<p class="text-xs text-muted-foreground">Streak</p>
			<p class="mt-1 font-mono text-xl font-semibold tabular-nums">
				{stats.currentStreak}d
			</p>
			<p class="text-xs text-muted-foreground">Best: {stats.longestStreak}d</p>
		</div>
	</div>

	{#if routine.checklistItems.length > 0}
		<section class="space-y-3">
			<h2 class="text-base font-semibold tracking-tight">{m.routines_checklist()}</h2>
			<ol class="space-y-1.5 text-sm">
				{#each routine.checklistItems as item, idx (item.id)}
					<li class="flex items-center gap-2.5">
						<span class="w-5 font-mono text-xs text-muted-foreground">{idx + 1}.</span>
						<span>{item.label}</span>
					</li>
				{/each}
			</ol>
		</section>
		<Separator />
	{/if}

	<section class="space-y-3">
		<div class="flex items-center justify-between gap-2">
			<div>
				<h2 class="text-base font-semibold tracking-tight">Recent Occurrences</h2>
				<p class="text-sm text-muted-foreground">
					Latest completions, real durations, and variance against estimate
				</p>
			</div>

			{#if data.detail.completions.length > 0}
				<form
					method="POST"
					action="?/undo"
					use:enhance={() => {
						return async ({ result, update }) => {
							if (result.type === 'success') toast('Removed latest completion');
							await update();
						};
					}}
				>
					<Button type="submit" variant="outline" size="sm">
						<Undo2 class="size-3.5" />
						{m.routines_undo_last()}
					</Button>
				</form>
			{/if}
		</div>

		{#if data.detail.completions.length === 0}
			<p class="py-10 text-center text-sm text-muted-foreground">
				No completions recorded for this routine yet.
			</p>
		{:else}
			<div class="rounded-2xl border">
				<Table.Root>
					<Table.Header>
						<Table.Row>
							<Table.Head>Completed At</Table.Head>
							<Table.Head>Duration</Table.Head>
							<Table.Head>Delta vs Est.</Table.Head>
							<Table.Head>{m.common_status()}</Table.Head>
							<Table.Head class="hidden md:table-cell">{m.common_notes()}</Table.Head>
						</Table.Row>
					</Table.Header>
					<Table.Body>
						{#each data.detail.completions as comp (comp.id)}
							{@const delta =
								comp.actualDurationSeconds !== null
									? comp.actualDurationSeconds - routine.estimatedMinutes * 60
									: null}
							<Table.Row>
								<Table.Cell class="font-mono tabular-nums">
									{formatDateTime(comp.completedAt)}
								</Table.Cell>
								<Table.Cell class="font-mono tabular-nums">
									{comp.actualDurationSeconds !== null
										? formatDuration(comp.actualDurationSeconds, { showSeconds: true })
										: `~${routine.estimatedMinutes}m`}
								</Table.Cell>
								<Table.Cell class="font-mono tabular-nums">
									{#if delta !== null}
										<span
											class={delta <= 0
												? 'text-emerald-600 dark:text-emerald-400'
												: 'text-amber-600 dark:text-amber-400'}
										>
											{formatDeltaSeconds(delta)}
										</span>
									{:else}
										<span class="text-muted-foreground">—</span>
									{/if}
								</Table.Cell>
								<Table.Cell>
									{#if comp.onTime}
										<Badge variant="secondary" class="text-emerald-600 dark:text-emerald-400">
											On time
										</Badge>
									{:else}
										<Badge
											variant="outline"
											class="border-amber-400/50 bg-amber-500/10 text-amber-700 dark:text-amber-300"
										>
											Late
										</Badge>
									{/if}
								</Table.Cell>
								<Table.Cell class="hidden max-w-72 truncate text-muted-foreground md:table-cell">
									{comp.notes ?? '—'}
								</Table.Cell>
							</Table.Row>
						{/each}
					</Table.Body>
				</Table.Root>
			</div>
		{/if}
	</section>
</div>

<RoutineFormDialog
	bind:open={editOpen}
	groups={data.groups}
	categories={data.categories}
	activities={data.activities}
	tags={data.tags}
	editing={routine}
	onClose={() => (editOpen = false)}
/>

<AlertDialog.Root bind:open={deleteOpen}>
	<AlertDialog.Content>
		<AlertDialog.Header>
			<AlertDialog.Title>{m.routines_delete_confirm_title()}</AlertDialog.Title>
			<AlertDialog.Description>{m.routines_delete_confirm_desc()}</AlertDialog.Description>
		</AlertDialog.Header>
		<AlertDialog.Footer>
			<AlertDialog.Cancel>{m.common_cancel()}</AlertDialog.Cancel>
			<form method="POST" action="?/delete">
				<AlertDialog.Action type="submit" variant="destructive">
					{m.common_delete()}
				</AlertDialog.Action>
			</form>
		</AlertDialog.Footer>
	</AlertDialog.Content>
</AlertDialog.Root>
