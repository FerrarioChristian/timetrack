<script lang="ts">
	import Moon from '@lucide/svelte/icons/moon';
	import Sparkles from '@lucide/svelte/icons/sparkles';
	import SlidersHorizontal from '@lucide/svelte/icons/sliders-horizontal';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { formatDuration } from '#lib/utils/duration.js';
	import { FOCUS_LEVELS, FOCUS_LEVEL_META } from '#lib/utils/focus.js';
	import type { DailyBudgetResult } from '#lib/server/domain/budget.js';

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

	let barDenominator = $derived(
		Math.max(1, budget.wakingBudgetMinutes, budget.plannedTotalMinutes)
	);
	let highPct = $derived((budget.plannedByFocus.HIGH / barDenominator) * 100);
	let medPct = $derived((budget.plannedByFocus.MEDIUM / barDenominator) * 100);
	let lowPct = $derived((budget.plannedByFocus.LOW / barDenominator) * 100);
</script>

<section class="space-y-3 border-b pb-4">
	<div class="flex flex-wrap items-center justify-between gap-2">
		<div class="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
			<h1 class="text-xl font-semibold tracking-tight">{formattedDate}</h1>
			{#if isAfterMidnightNow}
				<Badge variant="outline" class="gap-1 font-normal text-muted-foreground">
					<Moon class="size-3 text-indigo-500" />
					Late night · resets {rolloverHHMM}
				</Badge>
			{/if}
			<span class="font-mono text-xs text-muted-foreground tabular-nums">
				{wakeTime}–{bedTime} ({formatDuration(budget.wakingBudgetMinutes * 60)})
			</span>
		</div>

		<div class="flex items-center gap-1.5">
			{#if budget.isSleepLogged}
				<Button variant="ghost" size="xs" onclick={onOpenSleep}>
					<Moon class="size-3.5 text-indigo-500" />
					{formatDuration(budget.sleepMinutes * 60)} sleep
				</Button>
			{/if}
			<Button variant="ghost" size="xs" onclick={onOpenSchedule}>
				<SlidersHorizontal class="size-3.5" />
				Schedule
			</Button>
		</div>
	</div>

	<div class="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs">
		<div class="flex items-baseline gap-1.5">
			<span class="text-muted-foreground">Planned</span>
			<span class="font-mono text-sm font-semibold tabular-nums">
				{formatDuration(budget.plannedTotalMinutes * 60)}
			</span>
			<span class="text-muted-foreground">
				({formatDuration(budget.plannedRemainingMinutes * 60)} left)
			</span>
		</div>

		<div class="flex items-baseline gap-1.5">
			<span class="text-muted-foreground">Tracked</span>
			<span class="font-mono text-sm font-semibold tabular-nums">
				{formatDuration(budget.trackedWallClockMinutes * 60)}
			</span>
			{#if budget.multitaskedBonusMinutes > 0}
				<span class="inline-flex items-center gap-0.5 text-emerald-600 dark:text-emerald-400">
					<Sparkles class="size-3" />+{formatDuration(budget.multitaskedBonusMinutes * 60)}
				</span>
			{/if}
		</div>

		<div class="flex items-baseline gap-1.5">
			<span class="text-muted-foreground">
				{budget.overbookedMinutes > 0 ? 'Overbooked' : 'Free'}
			</span>
			<span
				class="font-mono text-sm font-semibold tabular-nums {budget.overbookedMinutes > 0
					? 'text-destructive'
					: 'text-emerald-600 dark:text-emerald-400'}"
			>
				{budget.overbookedMinutes > 0
					? `-${formatDuration(budget.overbookedMinutes * 60)}`
					: formatDuration(budget.remainingFreeMinutes * 60)}
			</span>
			<span class="text-muted-foreground">({budget.utilizationPercent}%)</span>
		</div>

		<div class="ml-auto hidden flex-wrap items-center gap-3 sm:flex">
			{#each FOCUS_LEVELS as lvl (lvl)}
				{#if budget.plannedByFocus[lvl] > 0}
					<span class="inline-flex items-center gap-1 text-muted-foreground">
						<span class="size-1.5 rounded-full {FOCUS_LEVEL_META[lvl].dotClass}"></span>
						<span class="font-mono font-medium text-foreground tabular-nums">
							{formatDuration(budget.plannedByFocus[lvl] * 60)}
						</span>
					</span>
				{/if}
			{/each}
			{#if budget.overbookedMinutes > 0}
				<Badge variant="destructive" class="h-5 px-1.5 text-[11px]">Overbooked</Badge>
			{/if}
		</div>
	</div>

	<div class="flex h-1.5 w-full overflow-hidden rounded-full bg-muted">
		{#if highPct > 0}
			<div
				class="h-full bg-rose-500 transition-all"
				style="width: {highPct}%"
				title="Deep Focus: {formatDuration(budget.plannedByFocus.HIGH * 60)}"
			></div>
		{/if}
		{#if medPct > 0}
			<div
				class="h-full bg-amber-500 transition-all"
				style="width: {medPct}%"
				title="Medium Focus: {formatDuration(budget.plannedByFocus.MEDIUM * 60)}"
			></div>
		{/if}
		{#if lowPct > 0}
			<div
				class="h-full bg-emerald-500 transition-all"
				style="width: {lowPct}%"
				title="No Brain: {formatDuration(budget.plannedByFocus.LOW * 60)}"
			></div>
		{/if}
	</div>
</section>
