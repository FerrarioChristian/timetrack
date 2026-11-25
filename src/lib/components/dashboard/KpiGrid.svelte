<script lang="ts">
	import Clock from '@lucide/svelte/icons/clock';
	import CalendarRange from '@lucide/svelte/icons/calendar-range';
	import Repeat from '@lucide/svelte/icons/repeat';
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import * as Card from '#lib/components/ui/card/index.js';
	import { formatDuration } from '#lib/utils/duration.js';
	import * as m from '#lib/paraglide/messages.js';

	interface Props {
		totalSecondsToday: number;
		totalSecondsThisWeek: number;
		routineSummary: {
			dueTodayCount: number;
			overdueCount: number;
			completedTodayCount: number;
			totalEstimatedMinutesDue: number;
		};
	}

	let { totalSecondsToday, totalSecondsThisWeek, routineSummary }: Props = $props();
</script>

<div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
	<Card.Root class="border-border/80 shadow-none">
		<Card.Header class="flex flex-row items-center justify-between pb-2">
			<Card.Title class="text-xs font-medium tracking-wide text-muted-foreground uppercase">
				{m.dashboard_kpi_today()}
			</Card.Title>
			<Clock class="size-4 text-muted-foreground" />
		</Card.Header>
		<Card.Content>
			<p class="font-mono text-2xl font-semibold tracking-tight tabular-nums">
				{formatDuration(totalSecondsToday)}
			</p>
			<p class="mt-1 text-xs text-muted-foreground">Active & completed sessions today</p>
		</Card.Content>
	</Card.Root>

	<Card.Root class="border-border/80 shadow-none">
		<Card.Header class="flex flex-row items-center justify-between pb-2">
			<Card.Title class="text-xs font-medium tracking-wide text-muted-foreground uppercase">
				{m.dashboard_kpi_week()}
			</Card.Title>
			<CalendarRange class="size-4 text-muted-foreground" />
		</Card.Header>
		<Card.Content>
			<p class="font-mono text-2xl font-semibold tracking-tight tabular-nums">
				{formatDuration(totalSecondsThisWeek)}
			</p>
			<p class="mt-1 text-xs text-muted-foreground">Monday through Sunday total</p>
		</Card.Content>
	</Card.Root>

	<a href="/routines" class="group block sm:col-span-2 lg:col-span-1">
		<Card.Root
			class="h-full border-border/80 shadow-none transition-colors group-hover:border-foreground/30 group-hover:bg-muted/20"
		>
			<Card.Header class="flex flex-row items-center justify-between pb-2">
				<Card.Title class="text-xs font-medium tracking-wide text-muted-foreground uppercase">
					{m.dashboard_kpi_routines()}
				</Card.Title>
				<Repeat class="size-4 text-emerald-500" />
			</Card.Header>
			<Card.Content>
				<div class="flex items-baseline justify-between gap-2">
					<p class="font-mono text-2xl font-semibold tracking-tight tabular-nums">
						{routineSummary.dueTodayCount}
					</p>
					<span
						class="inline-flex items-center gap-1 text-xs text-muted-foreground group-hover:text-foreground"
					>
						{m.dashboard_kpi_routines_estimated({
							minutes: String(routineSummary.totalEstimatedMinutesDue)
						})}
						<ArrowRight class="size-3" />
					</span>
				</div>
				<div class="mt-1 flex items-center gap-2 text-xs">
					{#if routineSummary.overdueCount > 0}
						<span class="font-medium text-amber-600 dark:text-amber-400">
							{m.dashboard_kpi_routines_overdue({ count: String(routineSummary.overdueCount) })}
						</span>
						<span class="text-muted-foreground">·</span>
					{/if}
					<span class="text-muted-foreground">
						{m.dashboard_kpi_routines_completed({
							count: String(routineSummary.completedTodayCount)
						})}
					</span>
				</div>
			</Card.Content>
		</Card.Root>
	</a>
</div>
