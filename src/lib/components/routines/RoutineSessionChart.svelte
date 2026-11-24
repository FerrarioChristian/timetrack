<script lang="ts">
	import { BarChart } from 'layerchart';
	import * as Chart from '#lib/components/ui/chart/index.js';

	interface Props {
		data: Array<{ group: string; count: number }>;
	}

	let { data }: Props = $props();

	const chartConfig = {
		count: {
			label: 'Completions',
			color: 'var(--chart-2)'
		}
	} satisfies Chart.ChartConfig;
</script>

{#if data.length === 0}
	<div class="flex h-48 items-center justify-center text-xs text-muted-foreground">
		No completions recorded this week yet.
	</div>
{:else}
	<Chart.Container config={chartConfig} class="h-52 w-full">
		<BarChart
			{data}
			x="group"
			y="count"
			series={[{ key: 'count', label: 'Completions', color: 'var(--chart-2)' }]}
			props={{
				bars: { radius: 6, strokeWidth: 0 }
			}}
		>
			{#snippet tooltip()}
				<Chart.Tooltip />
			{/snippet}
		</BarChart>
	</Chart.Container>
{/if}
