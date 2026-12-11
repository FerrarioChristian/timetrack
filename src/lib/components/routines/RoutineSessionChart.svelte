<script lang="ts">
	import { BarChart } from 'layerchart';
	import * as Chart from '#lib/components/ui/chart/index.js';
	import * as m from '#lib/paraglide/messages.js';

	interface Props {
		data: Array<{ group: string; count: number }>;
	}

	let { data }: Props = $props();

	const chartConfig = $derived({
		count: {
			label: m.routines_chart_completions(),
			color: 'var(--chart-2)'
		}
	} satisfies Chart.ChartConfig);
</script>

{#if data.length === 0}
	<div class="flex h-48 items-center justify-center text-sm text-muted-foreground">
		{m.stats_routine_empty()}
	</div>
{:else}
	<Chart.Container config={chartConfig} class="h-52 w-full">
		<BarChart
			{data}
			x="group"
			y="count"
			series={[{ key: 'count', label: m.routines_chart_completions(), color: 'var(--chart-2)' }]}
			props={{
				bars: { radius: 8, rounded: 'top', strokeWidth: 0, fillOpacity: 0.9 },
				grid: { y: true, x: false }
			}}
		>
			{#snippet tooltip()}
				<Chart.Tooltip />
			{/snippet}
		</BarChart>
	</Chart.Container>
{/if}
