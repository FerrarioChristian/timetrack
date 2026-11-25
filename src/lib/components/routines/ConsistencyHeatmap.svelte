<script lang="ts">
	import Flame from '@lucide/svelte/icons/flame';
	import Trophy from '@lucide/svelte/icons/trophy';
	import CheckCheck from '@lucide/svelte/icons/check-check';
	import CalendarCheck from '@lucide/svelte/icons/calendar-check';
	import * as Card from '#lib/components/ui/card/index.js';
	import { buildConsistencyHeatmap, type HeatmapCompletionInput } from '#lib/domain/heatmap.js';
	import * as m from '#lib/paraglide/messages.js';

	interface Props {
		rawCompletions: HeatmapCompletionInput[];
		routines: Array<{ id: string; name: string; sessionGroup: string }>;
		todayStr: string;
	}

	let { rawCompletions, routines, todayStr }: Props = $props();
	let selectedRoutineId = $state<string>('all');

	let heatmap = $derived(
		buildConsistencyHeatmap({
			completions: rawCompletions,
			todayStr,
			weeks: 26,
			routineId: selectedRoutineId === 'all' ? null : selectedRoutineId
		})
	);

	const DAY_LABELS = ['Mon', '', 'Wed', '', 'Fri', '', 'Sun'];

	const LEVEL_CLASSES: Record<0 | 1 | 2 | 3 | 4, string> = {
		0: 'bg-muted/80 border-border/40',
		1: 'bg-emerald-200 dark:bg-emerald-950 border-emerald-300/60 dark:border-emerald-900',
		2: 'bg-emerald-400 dark:bg-emerald-800 border-emerald-500/50 dark:border-emerald-700',
		3: 'bg-emerald-500 dark:bg-emerald-600 border-emerald-600/50 dark:border-emerald-500',
		4: 'bg-emerald-600 dark:bg-emerald-400 border-emerald-700/50 dark:border-emerald-300'
	};

	const MONTH_NAMES = [
		'Jan',
		'Feb',
		'Mar',
		'Apr',
		'May',
		'Jun',
		'Jul',
		'Aug',
		'Sep',
		'Oct',
		'Nov',
		'Dec'
	];

	function monthLabelForCol(weekIdx: number): string {
		const firstCell = heatmap.weeks[weekIdx]?.[0];
		if (!firstCell) return '';
		const monthNum = Number(firstCell.date.slice(5, 7));
		if (weekIdx === 0) return MONTH_NAMES[monthNum - 1] ?? '';
		const prevMonthNum = Number(heatmap.weeks[weekIdx - 1]?.[0]?.date.slice(5, 7));
		return monthNum !== prevMonthNum ? (MONTH_NAMES[monthNum - 1] ?? '') : '';
	}
</script>

<Card.Root class="border-border/80 shadow-none">
	<Card.Header class="flex flex-row flex-wrap items-center justify-between gap-3 pb-3">
		<div>
			<Card.Title class="text-base font-medium">{m.heatmap_title()}</Card.Title>
			<Card.Description class="text-xs">{m.heatmap_subtitle()}</Card.Description>
		</div>

		<select
			bind:value={selectedRoutineId}
			aria-label="Filter heatmap by routine"
			class="h-8 rounded-md border border-input bg-background px-2.5 text-xs shadow-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"
		>
			<option value="all">{m.heatmap_filter_all()}</option>
			{#each routines as r (r.id)}
				<option value={r.id}>{r.name} ({r.sessionGroup})</option>
			{/each}
		</select>
	</Card.Header>

	<Card.Content class="space-y-5">
		<div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
			<div class="rounded-lg border border-border/70 bg-muted/20 p-3">
				<div class="flex items-center gap-1.5 text-[11px] text-muted-foreground">
					<Flame class="size-3.5 text-amber-500" />
					{m.heatmap_current_streak()}
				</div>
				<p class="mt-1 font-mono text-lg font-semibold tabular-nums">
					{heatmap.stats.currentStreak}
					<span class="text-xs font-normal text-muted-foreground">{m.heatmap_days_suffix()}</span>
				</p>
			</div>

			<div class="rounded-lg border border-border/70 bg-muted/20 p-3">
				<div class="flex items-center gap-1.5 text-[11px] text-muted-foreground">
					<Trophy class="size-3.5 text-emerald-500" />
					{m.heatmap_longest_streak()}
				</div>
				<p class="mt-1 font-mono text-lg font-semibold tabular-nums">
					{heatmap.stats.longestStreak}
					<span class="text-xs font-normal text-muted-foreground">{m.heatmap_days_suffix()}</span>
				</p>
			</div>

			<div class="rounded-lg border border-border/70 bg-muted/20 p-3">
				<div class="flex items-center gap-1.5 text-[11px] text-muted-foreground">
					<CheckCheck class="size-3.5 text-blue-500" />
					{m.heatmap_total_completions()}
				</div>
				<p class="mt-1 font-mono text-lg font-semibold tabular-nums">
					{heatmap.stats.totalCompletions}
				</p>
			</div>

			<div class="rounded-lg border border-border/70 bg-muted/20 p-3">
				<div class="flex items-center gap-1.5 text-[11px] text-muted-foreground">
					<CalendarCheck class="size-3.5 text-violet-500" />
					{m.heatmap_active_days()}
				</div>
				<p class="mt-1 font-mono text-lg font-semibold tabular-nums">
					{heatmap.stats.activeDays}
				</p>
			</div>
		</div>

		<div class="overflow-x-auto pb-1">
			<div class="inline-flex flex-col gap-1.5">
				<div class="flex gap-1 pl-8 text-[10px] text-muted-foreground">
					{#each heatmap.weeks as _w, wIdx (wIdx)}
						<div class="w-3.5 shrink-0 overflow-visible whitespace-nowrap">
							{monthLabelForCol(wIdx)}
						</div>
					{/each}
				</div>

				<div class="flex gap-1.5">
					<div class="flex w-6 flex-col justify-between py-0.5 text-[10px] text-muted-foreground">
						{#each DAY_LABELS as label, idx (idx)}
							<span class="h-3.5 leading-[14px]">{label}</span>
						{/each}
					</div>

					<div class="flex gap-1">
						{#each heatmap.weeks as week, wIdx (wIdx)}
							<div class="flex flex-col gap-1">
								{#each week as cell (cell.date)}
									<div
										title={`${cell.date}: ${cell.count} completion${cell.count === 1 ? '' : 's'}`}
										class="size-3.5 rounded-[3px] border transition-transform hover:scale-115 {cell.isFuture
											? 'border-transparent bg-transparent'
											: LEVEL_CLASSES[cell.level]}"
									></div>
								{/each}
							</div>
						{/each}
					</div>
				</div>
			</div>
		</div>

		<div class="flex items-center justify-end gap-1.5 text-[11px] text-muted-foreground">
			<span>{m.heatmap_less()}</span>
			{#each [0, 1, 2, 3, 4] as lvl (lvl)}
				<span class="size-3 rounded-[2px] border {LEVEL_CLASSES[lvl as 0 | 1 | 2 | 3 | 4]}"></span>
			{/each}
			<span>{m.heatmap_more()}</span>
		</div>
	</Card.Content>
</Card.Root>
