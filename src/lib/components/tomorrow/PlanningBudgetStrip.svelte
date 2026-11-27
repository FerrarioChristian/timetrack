<script lang="ts">
	import SlidersHorizontal from '@lucide/svelte/icons/sliders-horizontal';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { formatDuration } from '#lib/utils/duration.js';
	import { FOCUS_LEVELS, FOCUS_LEVEL_META } from '#lib/utils/focus.js';
	import type {
		PlannedDayBudgetResult,
		PlannerCapacityStatus
	} from '#lib/server/domain/planner.js';

	interface Props {
		formattedDate: string;
		budget: PlannedDayBudgetResult;
		wakeTime: string;
		bedTime: string;
		overlapCount: number;
		onOpenSchedule: () => void;
	}

	let { formattedDate, budget, wakeTime, bedTime, overlapCount, onOpenSchedule }: Props = $props();

	const STATUS_META: Record<PlannerCapacityStatus, { label: string; className: string }> = {
		LIGHT: {
			label: 'Light day',
			className: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
		},
		BALANCED: {
			label: 'Balanced',
			className: 'border-blue-500/40 bg-blue-500/10 text-blue-700 dark:text-blue-300'
		},
		HEAVY: {
			label: 'Heavy day',
			className: 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300'
		},
		OVERBOOKED: {
			label: 'Overbooked',
			className: 'border-destructive/40 bg-destructive/10 text-destructive'
		}
	};

	let status = $derived(STATUS_META[budget.status]);
	let barDenom = $derived(Math.max(1, budget.wakingCapacityMinutes, budget.totalPlannedMinutes));
	let workPct = $derived((budget.workMinutes / barDenom) * 100);
	let routinePct = $derived((budget.routineMinutes / barDenom) * 100);
	let eventPct = $derived((budget.eventMinutes / barDenom) * 100);
	let freePct = $derived(Math.max(0, 100 - workPct - routinePct - eventPct));
</script>

<section class="space-y-3 border-b pb-4">
	<div class="flex flex-wrap items-center justify-between gap-2">
		<div class="flex flex-wrap items-center gap-x-2.5 gap-y-1">
			<h1 class="text-xl font-semibold tracking-tight">Tomorrow · {formattedDate}</h1>
			<Badge variant="outline" class="h-5 px-2 text-xs font-medium {status.className}">
				{status.label}
			</Badge>
			{#if overlapCount > 0}
				<Badge
					variant="outline"
					class="h-5 border-amber-500/40 bg-amber-500/10 px-2 text-xs font-medium text-amber-700 dark:text-amber-300"
				>
					{overlapCount} time {overlapCount === 1 ? 'overlap' : 'overlaps'}
				</Badge>
			{/if}
			<span class="text-xs text-muted-foreground tabular-nums">
				{wakeTime}–{bedTime} ({formatDuration(budget.wakingCapacityMinutes * 60)} awake)
			</span>
		</div>

		<Button variant="ghost" size="xs" onclick={onOpenSchedule}>
			<SlidersHorizontal class="size-3.5" />
			Schedule
		</Button>
	</div>

	<div class="grid grid-cols-2 gap-x-6 gap-y-2.5 sm:grid-cols-4">
		<div>
			<p class="text-xs text-muted-foreground">Total planned</p>
			<div class="mt-0.5 flex items-baseline gap-1.5 tabular-nums">
				<span class="text-base font-semibold">
					{formatDuration(budget.totalPlannedMinutes * 60)}
				</span>
				<span class="text-xs text-muted-foreground">{budget.utilizationPercent}% of day</span>
			</div>
			<p class="text-xs text-muted-foreground tabular-nums">
				{budget.workCount + budget.routineCount + budget.eventCount} items scheduled
			</p>
		</div>

		<div>
			<p class="text-xs text-muted-foreground">Work &amp; Projects</p>
			<div class="mt-0.5 flex items-baseline gap-1.5 tabular-nums">
				<span class="text-base font-semibold text-blue-600 dark:text-blue-400">
					{formatDuration(budget.workMinutes * 60)}
				</span>
			</div>
			<p class="text-xs text-muted-foreground tabular-nums">
				{budget.workCount}
				{budget.workCount === 1 ? 'task' : 'tasks'} &amp; work blocks
			</p>
		</div>

		<div>
			<p class="text-xs text-muted-foreground">Routines</p>
			<div class="mt-0.5 flex items-baseline gap-1.5 tabular-nums">
				<span class="text-base font-semibold text-emerald-600 dark:text-emerald-400">
					{formatDuration(budget.routineMinutes * 60)}
				</span>
				{#if budget.eventMinutes > 0}
					<span class="text-xs text-violet-600 dark:text-violet-400">
						+{formatDuration(budget.eventMinutes * 60)} events
					</span>
				{/if}
			</div>
			<p class="text-xs text-muted-foreground tabular-nums">
				{budget.routineCount}
				{budget.routineCount === 1 ? 'routine' : 'routines'} projected
			</p>
		</div>

		<div>
			<p class="text-xs text-muted-foreground">
				{budget.overbookedMinutes > 0 ? 'Over capacity' : 'Free buffer'}
			</p>
			<div class="mt-0.5 flex items-baseline gap-1.5 tabular-nums">
				<span
					class="text-base font-semibold {budget.overbookedMinutes > 0
						? 'text-destructive'
						: 'text-foreground'}"
				>
					{budget.overbookedMinutes > 0
						? `-${formatDuration(budget.overbookedMinutes * 60)}`
						: formatDuration(budget.freeBufferMinutes * 60)}
				</span>
				{#if budget.overbookedMinutes === 0}
					<span class="text-xs text-muted-foreground">{budget.freePercent}% free</span>
				{/if}
			</div>
			<p class="text-xs text-muted-foreground tabular-nums">
				{budget.overbookedMinutes > 0 ? 'Postpone or trim items' : 'Unscheduled margin'}
			</p>
		</div>
	</div>

	<!-- Segmented Capacity Bar + Inline Focus Mix -->
	<div class="space-y-1.5">
		<div class="flex h-2 w-full overflow-hidden rounded-full bg-muted">
			{#if workPct > 0}
				<div
					class="h-full bg-blue-500 transition-all"
					style="width: {workPct}%"
					title="Work & Projects: {formatDuration(budget.workMinutes * 60)}"
				></div>
			{/if}
			{#if routinePct > 0}
				<div
					class="h-full bg-emerald-500 transition-all"
					style="width: {routinePct}%"
					title="Routines: {formatDuration(budget.routineMinutes * 60)}"
				></div>
			{/if}
			{#if eventPct > 0}
				<div
					class="h-full bg-violet-500 transition-all"
					style="width: {eventPct}%"
					title="Events: {formatDuration(budget.eventMinutes * 60)}"
				></div>
			{/if}
			{#if freePct > 0}
				<div
					class="h-full bg-muted transition-all"
					style="width: {freePct}%"
					title="Free buffer: {formatDuration(budget.freeBufferMinutes * 60)}"
				></div>
			{/if}
		</div>

		<div class="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
			<div class="flex flex-wrap items-center gap-3.5 tabular-nums">
				<span class="inline-flex items-center gap-1.5">
					<span class="size-2 rounded-full bg-blue-500"></span>
					Work {formatDuration(budget.workMinutes * 60)}
				</span>
				<span class="inline-flex items-center gap-1.5">
					<span class="size-2 rounded-full bg-emerald-500"></span>
					Routines {formatDuration(budget.routineMinutes * 60)}
				</span>
				{#if budget.eventMinutes > 0}
					<span class="inline-flex items-center gap-1.5">
						<span class="size-2 rounded-full bg-violet-500"></span>
						Events {formatDuration(budget.eventMinutes * 60)}
					</span>
				{/if}
			</div>

			<div class="flex flex-wrap items-center gap-3 tabular-nums">
				<span class="opacity-70">Focus mix:</span>
				{#each FOCUS_LEVELS as lvl (lvl)}
					{#if budget.byFocus[lvl] > 0}
						<span class="inline-flex items-center gap-1">
							<span class="size-1.5 rounded-full {FOCUS_LEVEL_META[lvl].dotClass}"></span>
							<span>{FOCUS_LEVEL_META[lvl].label}</span>
							<span class="font-medium text-foreground">
								{formatDuration(budget.byFocus[lvl] * 60)}
							</span>
						</span>
					{/if}
				{/each}
			</div>
		</div>
	</div>
</section>
