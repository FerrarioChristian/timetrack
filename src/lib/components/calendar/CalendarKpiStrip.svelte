<script lang="ts">
	import * as Card from '#lib/components/ui/card/index.js';
	import { formatDuration, formatMinutes } from '#lib/utils/duration.js';
	import * as m from '#lib/paraglide/messages.js';

	interface Props {
		kpis: {
			totalTrackedSeconds: number;
			totalTargetMinutes: number;
			routinesCompleted: number;
			eventsCompleted: number;
			eventsTotal: number;
		};
	}

	let { kpis }: Props = $props();
</script>

<div class="grid grid-cols-2 gap-3 lg:grid-cols-4">
	<Card.Root class="border-border/80 shadow-none">
		<Card.Content class="p-3.5">
			<p class="text-xs text-muted-foreground">{m.calendar_kpi_tracked()}</p>
			<p class="mt-1 font-mono text-xl font-semibold text-blue-600 tabular-nums dark:text-blue-400">
				{formatDuration(kpis.totalTrackedSeconds)}
			</p>
		</Card.Content>
	</Card.Root>

	<Card.Root class="border-border/80 shadow-none">
		<Card.Content class="p-3.5">
			<p class="text-xs text-muted-foreground">{m.calendar_kpi_target()}</p>
			<p class="mt-1 font-mono text-xl font-semibold tabular-nums">
				{formatMinutes(kpis.totalTargetMinutes)}
			</p>
		</Card.Content>
	</Card.Root>

	<Card.Root class="border-border/80 shadow-none">
		<Card.Content class="p-3.5">
			<p class="text-xs text-muted-foreground">{m.calendar_kpi_routines()}</p>
			<p
				class="mt-1 font-mono text-xl font-semibold text-emerald-600 tabular-nums dark:text-emerald-400"
			>
				{kpis.routinesCompleted}
			</p>
		</Card.Content>
	</Card.Root>

	<Card.Root class="border-border/80 shadow-none">
		<Card.Content class="p-3.5">
			<p class="text-xs text-muted-foreground">{m.calendar_kpi_plans()}</p>
			<p
				class="mt-1 font-mono text-xl font-semibold text-violet-600 tabular-nums dark:text-violet-400"
			>
				{kpis.eventsCompleted}
				<span class="text-xs font-normal text-muted-foreground">/ {kpis.eventsTotal}</span>
			</p>
		</Card.Content>
	</Card.Root>
</div>
