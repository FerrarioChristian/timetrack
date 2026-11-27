<script lang="ts">
	import Moon from '@lucide/svelte/icons/moon';
	import Sparkles from '@lucide/svelte/icons/sparkles';
	import SlidersHorizontal from '@lucide/svelte/icons/sliders-horizontal';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { formatDuration } from '#lib/utils/duration.js';
	import type { DailyBudgetResult, DayPaceStatus } from '#lib/server/domain/budget.js';

	interface Props {
		formattedDate: string;
		isAfterMidnightNow?: boolean;
		rolloverHHMM?: string;
		budget: DailyBudgetResult;
		wakeTime: string;
		bedTime: string;
		onOpenSchedule: () => void;
		onOpenSleep: () => void;
	}

	let {
		formattedDate,
		isAfterMidnightNow = false,
		rolloverHHMM = '00:00',
		budget,
		wakeTime,
		bedTime,
		onOpenSchedule,
		onOpenSleep
	}: Props = $props();

	let totalDayMinutes = $derived(
		Math.max(1, budget.wakingElapsedMinutes + budget.wakingRemainingMinutes)
	);
	let elapsedPct = $derived(
		Math.min(100, Math.max(0, (budget.wakingElapsedMinutes / totalDayMinutes) * 100))
	);
	let upcomingCappedMinutes = $derived(
		Math.min(budget.plannedRemainingMinutes, budget.wakingRemainingMinutes)
	);
	let upcomingPct = $derived(
		Math.min(100 - elapsedPct, Math.max(0, (upcomingCappedMinutes / totalDayMinutes) * 100))
	);
	let freePct = $derived(Math.max(0, 100 - elapsedPct - upcomingPct));

	const PACE_META: Record<DayPaceStatus, { label: string; className: string }> = {
		IDLE: {
			label: 'Open day',
			className: 'border-border text-muted-foreground'
		},
		ALL_DONE: {
			label: 'All tasks done',
			className: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
		},
		AHEAD: {
			label: 'Ahead of pace',
			className: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
		},
		ON_TRACK: {
			label: 'On track',
			className: 'border-blue-500/40 bg-blue-500/10 text-blue-700 dark:text-blue-300'
		},
		BEHIND: {
			label: 'Behind pace',
			className: 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300'
		},
		OVERBOOKED: {
			label: 'Tight schedule',
			className: 'border-destructive/40 bg-destructive/10 text-destructive'
		}
	};

	let pace = $derived(PACE_META[budget.paceStatus]);
	let wakeLabel = $derived(budget.effectiveWakeTime || wakeTime);
	let dayRemainingPercent = $derived(Math.max(0, 100 - budget.dayElapsedPercent));
	let freeRemainingPercent = $derived(
		budget.wakingRemainingMinutes > 0 ? Math.max(0, 100 - budget.remainingLoadPercent) : 0
	);
</script>

<section class="space-y-3 border-b pb-4">
	<div class="flex flex-wrap items-center justify-between gap-2">
		<div class="flex flex-wrap items-center gap-x-2.5 gap-y-1">
			<h1 class="text-xl font-semibold tracking-tight">{formattedDate}</h1>
			<Badge variant="outline" class="h-5 px-2 text-xs font-medium {pace.className}">
				{pace.label}
			</Badge>
			{#if isAfterMidnightNow}
				<Badge variant="outline" class="h-5 gap-1 px-2 text-xs font-normal text-muted-foreground">
					<Moon class="size-3 text-indigo-500" />
					Late night · resets {rolloverHHMM}
				</Badge>
			{/if}
			<span class="text-xs text-muted-foreground tabular-nums">
				{wakeLabel}–{bedTime}
			</span>
		</div>

		<div class="flex items-center gap-1.5">
			{#if budget.isSleepLogged}
				<Button variant="ghost" size="xs" onclick={onOpenSleep}>
					<Moon class="size-3.5 text-indigo-500" />
					<span class="tabular-nums">{formatDuration(budget.sleepMinutes * 60)} sleep</span>
				</Button>
			{/if}
			<Button variant="ghost" size="xs" onclick={onOpenSchedule}>
				<SlidersHorizontal class="size-3.5" />
				Schedule
			</Button>
		</div>
	</div>

	<div class="grid grid-cols-2 gap-x-6 gap-y-2.5 sm:grid-cols-4">
		<div>
			<p class="text-xs text-muted-foreground">Awake time left</p>
			<div class="mt-0.5 flex items-baseline gap-1.5 tabular-nums">
				<span class="text-base font-semibold">
					{formatDuration(budget.wakingRemainingMinutes * 60)}
				</span>
				<span class="text-xs font-medium text-muted-foreground">
					{dayRemainingPercent}%
				</span>
			</div>
			<p class="text-xs text-muted-foreground tabular-nums">
				{formatDuration(budget.wakingElapsedMinutes * 60)} elapsed ({budget.dayElapsedPercent}%)
			</p>
		</div>

		<div>
			<p class="text-xs text-muted-foreground">Scheduled done</p>
			<div class="mt-0.5 flex items-baseline gap-1.5 tabular-nums">
				<span class="text-base font-semibold">{budget.taskCompletionPercent}%</span>
				<span class="text-xs text-muted-foreground">
					{budget.completedItemCount}/{budget.totalItemCount} tasks
				</span>
			</div>
			<p class="text-xs text-muted-foreground tabular-nums">
				{formatDuration(budget.trackedWallClockMinutes * 60)} tracked
				{#if budget.multitaskedBonusMinutes > 0}
					<span class="inline-flex items-center gap-0.5 text-emerald-600 dark:text-emerald-400">
						· <Sparkles class="size-3" />+{formatDuration(budget.multitaskedBonusMinutes * 60)}
					</span>
				{/if}
			</p>
		</div>

		<div>
			<p class="text-xs text-muted-foreground">Upcoming load</p>
			<div class="mt-0.5 flex items-baseline gap-1.5 tabular-nums">
				<span class="text-base font-semibold">
					{formatDuration(budget.plannedRemainingMinutes * 60)}
				</span>
				<span class="text-xs text-muted-foreground">
					{budget.remainingLoadPercent}% of time left
				</span>
			</div>
			<p class="text-xs text-muted-foreground tabular-nums">
				of {formatDuration(budget.plannedTotalMinutes * 60)} planned today
			</p>
		</div>

		<div>
			<p class="text-xs text-muted-foreground">
				{budget.remainingOverbookedMinutes > 0 ? 'Over bedtime' : 'Free time left'}
			</p>
			<div class="mt-0.5 flex items-baseline gap-1.5 tabular-nums">
				<span
					class="text-base font-semibold {budget.remainingOverbookedMinutes > 0
						? 'text-destructive'
						: 'text-emerald-600 dark:text-emerald-400'}"
				>
					{budget.remainingOverbookedMinutes > 0
						? `-${formatDuration(budget.remainingOverbookedMinutes * 60)}`
						: formatDuration(budget.remainingTrulyFreeMinutes * 60)}
				</span>
				{#if budget.remainingOverbookedMinutes === 0 && budget.wakingRemainingMinutes > 0}
					<span class="text-xs text-muted-foreground">
						{freeRemainingPercent}% of time left
					</span>
				{/if}
			</div>
			<p class="text-xs text-muted-foreground tabular-nums">
				{budget.remainingOverbookedMinutes > 0
					? 'Trim or postpone tasks'
					: `unscheduled until ${bedTime}`}
			</p>
		</div>
	</div>

	<!-- Visual Waking Day Timeline Bar: Elapsed | Upcoming Tasks | Free Remaining -->
	<div class="space-y-1.5">
		<div class="relative flex h-2 w-full overflow-hidden rounded-full bg-muted">
			{#if elapsedPct > 0}
				<div
					class="h-full bg-foreground/25 transition-all"
					style="width: {elapsedPct}%"
					title="Elapsed: {formatDuration(
						budget.wakingElapsedMinutes * 60
					)} ({budget.dayElapsedPercent}%)"
				></div>
			{/if}
			{#if upcomingPct > 0}
				<div
					class="h-full transition-all {budget.remainingOverbookedMinutes > 0
						? 'bg-destructive/80'
						: 'bg-blue-500/80'}"
					style="width: {upcomingPct}%"
					title="Upcoming tasks: {formatDuration(budget.plannedRemainingMinutes * 60)}"
				></div>
			{/if}
			{#if freePct > 0}
				<div
					class="h-full bg-emerald-500/25 transition-all"
					style="width: {freePct}%"
					title="Free time left: {formatDuration(budget.remainingTrulyFreeMinutes * 60)}"
				></div>
			{/if}
		</div>

		<div class="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
			<div class="flex flex-wrap items-center gap-3.5 tabular-nums">
				<span class="inline-flex items-center gap-1.5">
					<span class="size-2 rounded-full bg-foreground/30"></span>
					Elapsed {budget.dayElapsedPercent}%
				</span>
				<span class="inline-flex items-center gap-1.5">
					<span
						class="size-2 rounded-full {budget.remainingOverbookedMinutes > 0
							? 'bg-destructive'
							: 'bg-blue-500'}"
					></span>
					Next tasks {formatDuration(budget.plannedRemainingMinutes * 60)}
				</span>
				<span class="inline-flex items-center gap-1.5">
					<span class="size-2 rounded-full bg-emerald-500/60"></span>
					Free {formatDuration(budget.remainingTrulyFreeMinutes * 60)}
				</span>
			</div>
			<span class="tabular-nums">
				{wakeLabel} → {bedTime}
			</span>
		</div>
	</div>
</section>
