<script lang="ts">
	import { BarChart } from 'layerchart';
	import * as Chart from '#lib/components/ui/chart/index.js';
	import { formatDuration } from '#lib/utils/duration.js';
	import type { SleepTrendPoint } from '#lib/server/services/sleep.service.js';

	interface Props {
		data: SleepTrendPoint[];
		targetMinutes: number;
	}

	let { data, targetMinutes }: Props = $props();

	let hasData = $derived(data.some((d) => d.durationMinutes > 0));
	const chartConfig = {
		hours: {
			label: 'Sleep (h)',
			color: '#6366f1'
		}
	} satisfies Chart.ChartConfig;
</script>

{#if !hasData}
	<div class="flex h-48 items-center justify-center text-sm text-muted-foreground">
		No sleep logs recorded in the last 14 days.
	</div>
{:else}
	<div class="space-y-2">
		<Chart.Container config={chartConfig} class="h-52 w-full">
			<BarChart
				{data}
				x="label"
				y="hours"
				series={[{ key: 'hours', label: 'Sleep', color: '#6366f1' }]}
				props={{
					bars: { radius: 6, rounded: 'top', strokeWidth: 0, fillOpacity: 0.9 },
					grid: { y: true, x: false },
					yAxis: { format: (v: number) => `${v}h` }
				}}
			>
				{#snippet tooltip()}
					<Chart.Tooltip>
						{#snippet formatter({ item })}
							{@const hours = Number(item.value ?? 0)}
							<div class="flex w-full items-center justify-between gap-4">
								<span class="text-muted-foreground">Slept</span>
								<span class="font-mono font-medium tabular-nums">
									{formatDuration(Math.round(hours * 3600))}
								</span>
							</div>
						{/snippet}
					</Chart.Tooltip>
				{/snippet}
			</BarChart>
		</Chart.Container>
		<p class="text-right text-xs text-muted-foreground">
			Daily sleep target: <span class="font-mono font-medium text-foreground">
				{formatDuration(targetMinutes * 60)}
			</span>
		</p>
	</div>
{/if}
