<script lang="ts">
	import Moon from '@lucide/svelte/icons/moon';
	import Clock from '@lucide/svelte/icons/clock';
	import Sparkles from '@lucide/svelte/icons/sparkles';
	import SlidersHorizontal from '@lucide/svelte/icons/sliders-horizontal';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { formatDuration } from '#lib/utils/duration.js';
	import { FOCUS_LEVELS, FOCUS_LEVEL_META } from '#lib/utils/focus.js';
	import type { DailyBudgetResult } from '#lib/server/domain/budget.js';

	interface Props {
		budget: DailyBudgetResult;
		wakeTime: string;
		bedTime: string;
		onOpenSchedule: () => void;
		onOpenSleep: () => void;
	}

	let { budget, wakeTime, bedTime, onOpenSchedule, onOpenSleep }: Props = $props();

	let barDenominator = $derived(
		Math.max(1, budget.wakingBudgetMinutes, budget.plannedTotalMinutes)
	);
	let highPct = $derived((budget.plannedByFocus.HIGH / barDenominator) * 100);
	let medPct = $derived((budget.plannedByFocus.MEDIUM / barDenominator) * 100);
	let lowPct = $derived((budget.plannedByFocus.LOW / barDenominator) * 100);
</script>

<section class="space-y-4 border-y py-5">
	<div class="flex flex-wrap items-center justify-between gap-2">
		<div class="space-y-0.5">
			<h2 class="text-sm font-semibold tracking-tight">Daily Time & Focus Budget</h2>
			<p class="text-xs text-muted-foreground">
				Waking window {wakeTime} – {bedTime} ({formatDuration(budget.wakingBudgetMinutes * 60)} available)
			</p>
		</div>

		<div class="flex items-center gap-1.5">
			{#if budget.isSleepLogged}
				<Button variant="ghost" size="sm" onclick={onOpenSleep}>
					<Moon class="size-3.5 text-indigo-500" />
					{formatDuration(budget.sleepMinutes * 60)} sleep
				</Button>
			{/if}
			<Button variant="ghost" size="icon-sm" onclick={onOpenSchedule} title="Daily schedule">
				<SlidersHorizontal class="size-4" />
			</Button>
		</div>
	</div>

	<div class="grid grid-cols-2 gap-6 sm:grid-cols-4">
		<div>
			<p class="text-xs text-muted-foreground">Planned Today</p>
			<p class="mt-0.5 font-mono text-2xl font-semibold tabular-nums">
				{formatDuration(budget.plannedTotalMinutes * 60)}
			</p>
			<p class="text-xs text-muted-foreground">
				{formatDuration(budget.plannedRemainingMinutes * 60)} remaining
			</p>
		</div>

		<div>
			<p class="text-xs text-muted-foreground">Tracked Today</p>
			<p class="mt-0.5 font-mono text-2xl font-semibold tabular-nums">
				{formatDuration(budget.trackedWallClockMinutes * 60)}
			</p>
			{#if budget.multitaskedBonusMinutes > 0}
				<p class="inline-flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400">
					<Sparkles class="size-3" />
					+{formatDuration(budget.multitaskedBonusMinutes * 60)} multitasked
				</p>
			{:else}
				<p class="text-xs text-muted-foreground">Wall-clock time</p>
			{/if}
		</div>

		<div>
			<p class="text-xs text-muted-foreground">
				{budget.overbookedMinutes > 0 ? 'Overbooked' : 'Free Space'}
			</p>
			<p
				class="mt-0.5 font-mono text-2xl font-semibold tabular-nums {budget.overbookedMinutes > 0
					? 'text-destructive'
					: 'text-emerald-600 dark:text-emerald-400'}"
			>
				{budget.overbookedMinutes > 0
					? `-${formatDuration(budget.overbookedMinutes * 60)}`
					: formatDuration(budget.remainingFreeMinutes * 60)}
			</p>
			<p class="text-xs text-muted-foreground">{budget.utilizationPercent}% day load</p>
		</div>

		<div>
			<p class="text-xs text-muted-foreground">Sleep Allowance</p>
			<p class="mt-0.5 font-mono text-2xl font-semibold tabular-nums">
				{formatDuration(budget.sleepMinutes * 60)}
			</p>
			<p class="inline-flex items-center gap-1 text-xs text-muted-foreground">
				<Clock class="size-3" />
				{budget.isSleepLogged
					? `Target ${formatDuration(budget.sleepTargetMinutes * 60)}`
					: 'Using default target'}
			</p>
		</div>
	</div>

	<div class="space-y-2">
		<div class="flex h-2 w-full overflow-hidden rounded-full bg-muted">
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

		<div class="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
			<div class="flex flex-wrap items-center gap-3">
				{#each FOCUS_LEVELS as lvl (lvl)}
					<span class="inline-flex items-center gap-1.5">
						<span class="size-2 rounded-full {FOCUS_LEVEL_META[lvl].dotClass}"></span>
						<span>{FOCUS_LEVEL_META[lvl].label}:</span>
						<span class="font-mono font-medium text-foreground tabular-nums">
							{formatDuration(budget.plannedByFocus[lvl] * 60)}
						</span>
					</span>
				{/each}
			</div>

			{#if budget.overbookedMinutes > 0}
				<Badge variant="destructive">Consider postponing or trimming tasks</Badge>
			{/if}
		</div>
	</div>
</section>
