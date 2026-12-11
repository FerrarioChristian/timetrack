<script lang="ts">
	import { formatDuration, formatMinutes } from '#lib/utils/duration.js';
	import * as m from '#lib/paraglide/messages.js';

	interface Props {
		kpis: {
			totalTrackedSeconds: number;
			totalTargetMinutes: number;
			routinesCompleted: number;
			routinesTotal: number;
			eventsCompleted: number;
			eventsTotal: number;
		};
	}

	let { kpis }: Props = $props();

	let workCompletionPct = $derived(
		kpis.totalTargetMinutes > 0
			? Math.min(100, Math.round((kpis.totalTrackedSeconds / (kpis.totalTargetMinutes * 60)) * 100))
			: 0
	);
	let routinesPct = $derived(
		kpis.routinesTotal > 0 ? Math.round((kpis.routinesCompleted / kpis.routinesTotal) * 100) : 0
	);
</script>

<section class="space-y-3 pb-4">
	<div class="grid grid-cols-2 gap-x-6 gap-y-2.5 sm:grid-cols-4">
		<div>
			<p class="text-xs text-muted-foreground">{m.calendar_kpi_tracked()}</p>
			<div class="mt-0.5 flex items-baseline gap-1.5 tabular-nums">
				<span class="text-base font-semibold text-blue-600 dark:text-blue-400">
					{formatDuration(kpis.totalTrackedSeconds, { showSeconds: false })}
				</span>
				{#if kpis.totalTargetMinutes > 0}
					<span class="text-xs text-muted-foreground">
						{m.calendar_kpi_of_planned({ percent: String(workCompletionPct) })}
					</span>
				{/if}
			</div>
			<p class="text-xs text-muted-foreground">{m.calendar_kpi_logged_period()}</p>
		</div>

		<div>
			<p class="text-xs text-muted-foreground">{m.calendar_kpi_target()}</p>
			<div class="mt-0.5 flex items-baseline gap-1.5 tabular-nums">
				<span class="text-base font-semibold">
					{formatMinutes(kpis.totalTargetMinutes)}
				</span>
			</div>
			<p class="text-xs text-muted-foreground">{m.calendar_kpi_blocks_todos()}</p>
		</div>

		<div>
			<p class="text-xs text-muted-foreground">{m.calendar_kpi_routines()}</p>
			<div class="mt-0.5 flex items-baseline gap-1.5 tabular-nums">
				<span class="text-base font-semibold text-emerald-600 dark:text-emerald-400">
					{kpis.routinesCompleted}
				</span>
				<span class="text-xs text-muted-foreground">/ {kpis.routinesTotal}</span>
			</div>
			<p class="text-xs text-muted-foreground tabular-nums">
				{m.calendar_kpi_completion_pct({ percent: String(routinesPct) })}
			</p>
		</div>

		<div>
			<p class="text-xs text-muted-foreground">{m.calendar_kpi_plans()}</p>
			<div class="mt-0.5 flex items-baseline gap-1.5 tabular-nums">
				<span class="text-base font-semibold text-violet-600 dark:text-violet-400">
					{kpis.eventsCompleted}
				</span>
				<span class="text-xs text-muted-foreground">/ {kpis.eventsTotal}</span>
			</div>
			<p class="text-xs text-muted-foreground">{m.calendar_kpi_scheduled_events()}</p>
		</div>
	</div>
</section>
