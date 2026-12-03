<script lang="ts">
	import Plus from '@lucide/svelte/icons/plus';
	import Check from '@lucide/svelte/icons/check';
	import * as Card from '#lib/components/ui/card/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { formatDuration, formatMinutes } from '#lib/utils/duration.js';
	import type { CalendarDayView } from '#lib/server/services/calendar.service.js';
	import * as m from '#lib/paraglide/messages.js';

	interface Props {
		days: CalendarDayView[];
		onSelectDay: (day: CalendarDayView) => void;
		onAddForDate: (dateStr: string) => void;
	}

	let { days, onSelectDay, onAddForDate }: Props = $props();

	const DAY_NAMES = [
		() => m.calendar_day_mon(),
		() => m.calendar_day_tue(),
		() => m.calendar_day_wed(),
		() => m.calendar_day_thu(),
		() => m.calendar_day_fri(),
		() => m.calendar_day_sat(),
		() => m.calendar_day_sun()
	];
</script>

<div class="grid gap-3 md:grid-cols-7">
	{#each days as day, idx (day.date)}
		<Card.Root size="sm" class="min-h-84 gap-0 py-0 {day.isToday ? 'ring-primary/50' : ''}">
			<div class="flex items-center justify-between border-b px-3 py-2.5">
				<button
					type="button"
					onclick={() => onSelectDay(day)}
					class="flex items-center gap-1.5 text-left hover:opacity-80"
				>
					<span class="text-xs font-medium text-muted-foreground uppercase">
						{DAY_NAMES[idx]()}
					</span>
					<span
						class="inline-flex size-7 items-center justify-center rounded-full text-sm font-semibold tabular-nums {day.isToday
							? 'bg-primary text-primary-foreground'
							: ''}"
					>
						{day.dayOfMonth}
					</span>
				</button>

				<Button
					variant="ghost"
					size="icon-sm"
					class="text-muted-foreground"
					onclick={() => onAddForDate(day.date)}
					aria-label="Add item"
				>
					<Plus class="size-4" />
				</Button>
			</div>

			<button
				type="button"
				onclick={() => onSelectDay(day)}
				class="flex flex-1 flex-col gap-3 p-3 text-left transition-colors hover:bg-muted/20"
			>
				{#if day.targetMinutes > 0 || day.trackedSeconds > 0}
					<div class="space-y-1.5 rounded-lg border border-blue-500/20 bg-blue-500/5 p-2.5">
						<div class="flex items-center justify-between gap-1 font-mono text-xs tabular-nums">
							<span class="font-medium text-blue-700 dark:text-blue-300">
								{formatDuration(day.trackedSeconds, { showSeconds: false })}
							</span>
							{#if day.targetMinutes > 0}
								<span class="text-muted-foreground">/ {formatMinutes(day.targetMinutes)}</span>
							{/if}
						</div>
						{#if day.targetMinutes > 0}
							<div class="h-1.5 w-full overflow-hidden rounded-full bg-blue-500/15">
								<div
									class="h-full rounded-full bg-blue-500"
									style="width: {day.workProgressPercent}%"
								></div>
							</div>
						{/if}
					</div>
				{/if}

				{#if day.routines.length > 0}
					<div class="space-y-1.5">
						<p class="text-xs font-medium text-muted-foreground">
							{m.calendar_routines_count({
								done: String(day.routines.filter((r) => r.status === 'COMPLETED').length),
								total: String(day.routines.length)
							})}
						</p>
						{#each day.routines.slice(0, 4) as r (r.routineId + r.status)}
							<div
								class="flex items-center gap-1.5 truncate rounded-md px-2 py-1 text-xs {r.status ===
								'COMPLETED'
									? 'bg-emerald-500/10 text-emerald-700 line-through opacity-75 dark:text-emerald-300'
									: r.status === 'OVERDUE'
										? 'bg-amber-500/10 text-amber-700 dark:text-amber-300'
										: 'bg-muted/60 text-foreground'}"
							>
								{#if r.status === 'COMPLETED'}
									<Check class="size-3.5 shrink-0" />
								{/if}
								<span class="truncate">{r.name}</span>
							</div>
						{/each}
						{#if day.routines.length > 4}
							<p class="px-1 text-xs text-muted-foreground">
								{m.calendar_more_count({ count: String(day.routines.length - 4) })}
							</p>
						{/if}
					</div>
				{/if}

				{#if day.events.length > 0}
					<div class="space-y-1.5">
						<p class="text-xs font-medium text-muted-foreground">{m.calendar_section_plans()}</p>
						{#each day.events.slice(0, 4) as ev (ev.id)}
							<div
								class="truncate rounded-md bg-violet-500/10 px-2 py-1 text-xs text-violet-700 dark:text-violet-300 {ev.completed
									? 'line-through opacity-60'
									: ''}"
							>
								{#if ev.startTime}
									<span class="mr-1 font-mono opacity-75">{ev.startTime}</span>
								{/if}
								{ev.title}
							</div>
						{/each}
					</div>
				{/if}
			</button>
		</Card.Root>
	{/each}
</div>
