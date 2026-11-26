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

<div class="grid grid-cols-2 gap-4 lg:grid-cols-4">
	<Card.Root>
		<Card.Header class="pb-2">
			<Card.Title class="text-sm font-medium text-muted-foreground">
				{m.calendar_kpi_tracked()}
			</Card.Title>
		</Card.Header>
		<Card.Content>
			<p class="font-mono text-2xl font-semibold text-blue-600 tabular-nums dark:text-blue-400">
				{formatDuration(kpis.totalTrackedSeconds)}
			</p>
		</Card.Content>
	</Card.Root>

	<Card.Root>
		<Card.Header class="pb-2">
			<Card.Title class="text-sm font-medium text-muted-foreground">
				{m.calendar_kpi_target()}
			</Card.Title>
		</Card.Header>
		<Card.Content>
			<p class="font-mono text-2xl font-semibold tabular-nums">
				{formatMinutes(kpis.totalTargetMinutes)}
			</p>
		</Card.Content>
	</Card.Root>

	<Card.Root>
		<Card.Header class="pb-2">
			<Card.Title class="text-sm font-medium text-muted-foreground">
				{m.calendar_kpi_routines()}
			</Card.Title>
		</Card.Header>
		<Card.Content>
			<p
				class="font-mono text-2xl font-semibold text-emerald-600 tabular-nums dark:text-emerald-400"
			>
				{kpis.routinesCompleted}
			</p>
		</Card.Content>
	</Card.Root>

	<Card.Root>
		<Card.Header class="pb-2">
			<Card.Title class="text-sm font-medium text-muted-foreground">
				{m.calendar_kpi_plans()}
			</Card.Title>
		</Card.Header>
		<Card.Content>
			<p class="font-mono text-2xl font-semibold text-violet-600 tabular-nums dark:text-violet-400">
				{kpis.eventsCompleted}
				<span class="text-sm font-normal text-muted-foreground">/ {kpis.eventsTotal}</span>
			</p>
		</Card.Content>
	</Card.Root>
</div>
