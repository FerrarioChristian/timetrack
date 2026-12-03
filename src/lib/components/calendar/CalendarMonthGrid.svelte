<script lang="ts">
	import * as Card from '#lib/components/ui/card/index.js';
	import { formatDuration, formatMinutes } from '#lib/utils/duration.js';
	import type { CalendarDayView } from '#lib/server/services/calendar.service.js';
	import * as m from '#lib/paraglide/messages.js';

	interface Props {
		days: CalendarDayView[];
		onSelectDay: (day: CalendarDayView) => void;
	}

	let { days, onSelectDay }: Props = $props();

	const HEADERS = [
		() => m.calendar_day_mon(),
		() => m.calendar_day_tue(),
		() => m.calendar_day_wed(),
		() => m.calendar_day_thu(),
		() => m.calendar_day_fri(),
		() => m.calendar_day_sat(),
		() => m.calendar_day_sun()
	];
</script>

<Card.Root class="gap-0 py-0">
	<div class="grid grid-cols-7 border-b bg-muted/35">
		{#each HEADERS as dayName, idx (idx)}
			<div class="px-2 py-2.5 text-center text-xs font-medium text-muted-foreground uppercase">
				{dayName()}
			</div>
		{/each}
	</div>

	<div class="grid grid-cols-7 divide-x divide-y divide-border/60">
		{#each days as day (day.date)}
			{@const routinesDone = day.routines.filter((r) => r.status === 'COMPLETED').length}
			{@const routinesTotal = day.routines.length}
			<button
				type="button"
				onclick={() => onSelectDay(day)}
				class="group flex min-h-32 flex-col gap-1.5 p-2.5 text-left transition-colors hover:bg-muted/35 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none {!day.isCurrentPeriod
					? 'bg-muted/20 opacity-50'
					: ''} {day.isToday ? 'bg-emerald-500/[0.04]' : ''}"
			>
				<div class="flex items-center justify-between gap-1">
					<span
						class="inline-flex size-7 items-center justify-center rounded-full text-sm font-medium tabular-nums {day.isToday
							? 'bg-primary font-semibold text-primary-foreground'
							: 'text-foreground'}"
					>
						{day.dayOfMonth}
					</span>
					{#if day.trackedSeconds > 0}
						<span
							class="font-mono text-xs font-medium text-blue-600 tabular-nums dark:text-blue-400"
						>
							{formatDuration(day.trackedSeconds, { showSeconds: false })}
						</span>
					{/if}
				</div>

				<div class="flex flex-1 flex-col gap-1 overflow-hidden">
					{#if day.targetMinutes > 0}
						<div
							class="truncate rounded-md bg-blue-500/10 px-2 py-0.5 font-mono text-xs font-medium text-blue-700 tabular-nums dark:text-blue-300"
						>
							{formatDuration(day.trackedSeconds, { showSeconds: false })} / {formatMinutes(
								day.targetMinutes
							)}
						</div>
					{/if}

					{#if routinesTotal > 0}
						{@const allDone = routinesDone === routinesTotal}
						<div
							class="truncate rounded-md px-2 py-0.5 text-xs font-medium {allDone
								? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
								: 'bg-amber-500/12 text-amber-700 dark:text-amber-300'}"
						>
							{m.calendar_routines_fraction({
								done: String(routinesDone),
								total: String(routinesTotal)
							})}
						</div>
					{/if}

					{#each day.events.slice(0, 2) as ev (ev.id)}
						<div
							class="truncate rounded-md bg-violet-500/12 px-2 py-0.5 text-xs text-violet-700 dark:text-violet-300 {ev.completed
								? 'line-through opacity-60'
								: ''}"
						>
							{#if ev.startTime}
								<span class="mr-1 font-mono opacity-75">{ev.startTime}</span>
							{/if}
							{ev.title}
						</div>
					{/each}

					{#if day.events.length > 2}
						<span class="px-1 text-xs text-muted-foreground">
							{m.calendar_more_count({ count: String(day.events.length - 2) })}
						</span>
					{/if}
				</div>
			</button>
		{/each}
	</div>
</Card.Root>
