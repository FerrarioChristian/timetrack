<script lang="ts">
	import Plus from '@lucide/svelte/icons/plus';
	import Check from '@lucide/svelte/icons/check';
	import { Button } from '#lib/components/ui/button/index.js';
	import { formatDuration, formatMinutes } from '#lib/utils/duration.js';
	import type { CalendarDayView } from '#lib/server/services/calendar.service.js';

	interface Props {
		days: CalendarDayView[];
		onSelectDay: (day: CalendarDayView) => void;
		onAddForDate: (dateStr: string) => void;
	}

	let { days, onSelectDay, onAddForDate }: Props = $props();

	const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
</script>

<div class="grid gap-3 md:grid-cols-7">
	{#each days as day, idx (day.date)}
		<div
			class="flex min-h-80 flex-col rounded-lg border border-border/80 bg-card {day.isToday
				? 'ring-1 ring-primary/40'
				: ''}"
		>
			<div class="flex items-center justify-between border-b border-border/60 px-2.5 py-2">
				<button
					type="button"
					onclick={() => onSelectDay(day)}
					class="flex items-center gap-1.5 text-left hover:opacity-80"
				>
					<span class="text-[11px] font-medium text-muted-foreground uppercase">
						{DAY_NAMES[idx]}
					</span>
					<span
						class="inline-flex size-6 items-center justify-center rounded-full text-xs font-semibold tabular-nums {day.isToday
							? 'bg-primary text-primary-foreground'
							: ''}"
					>
						{day.dayOfMonth}
					</span>
				</button>

				<Button
					variant="ghost"
					size="icon-sm"
					class="size-6 text-muted-foreground"
					onclick={() => onAddForDate(day.date)}
					aria-label="Add item"
				>
					<Plus class="size-3.5" />
				</Button>
			</div>

			<button
				type="button"
				onclick={() => onSelectDay(day)}
				class="flex flex-1 flex-col gap-2.5 p-2.5 text-left hover:bg-muted/20"
			>
				{#if day.targetMinutes > 0 || day.trackedSeconds > 0}
					<div class="space-y-1.5 rounded-md border border-blue-500/20 bg-blue-500/5 p-2">
						<div class="flex items-center justify-between gap-1 font-mono text-[11px] tabular-nums">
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
					<div class="space-y-1">
						<p class="text-[10px] font-medium tracking-wide text-muted-foreground uppercase">
							Routines ({day.routines.filter((r) => r.status === 'COMPLETED').length}/{day.routines
								.length})
						</p>
						{#each day.routines.slice(0, 4) as r (r.routineId + r.status)}
							<div
								class="flex items-center gap-1.5 truncate rounded px-1.5 py-0.5 text-[11px] {r.status ===
								'COMPLETED'
									? 'bg-emerald-500/10 text-emerald-700 line-through opacity-75 dark:text-emerald-300'
									: r.status === 'OVERDUE'
										? 'bg-amber-500/10 text-amber-700 dark:text-amber-300'
										: 'bg-muted/60 text-foreground'}"
							>
								{#if r.status === 'COMPLETED'}
									<Check class="size-3 shrink-0" />
								{/if}
								<span class="truncate">{r.name}</span>
							</div>
						{/each}
						{#if day.routines.length > 4}
							<p class="px-1 text-[10px] text-muted-foreground">+{day.routines.length - 4} more</p>
						{/if}
					</div>
				{/if}

				{#if day.events.length > 0}
					<div class="space-y-1">
						<p class="text-[10px] font-medium tracking-wide text-muted-foreground uppercase">
							Plans
						</p>
						{#each day.events.slice(0, 4) as ev (ev.id)}
							<div
								class="truncate rounded bg-violet-500/10 px-1.5 py-0.5 text-[11px] text-violet-700 dark:text-violet-300 {ev.completed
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
		</div>
	{/each}
</div>
