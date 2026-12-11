<script lang="ts">
	import { goto } from '$app/navigation';
	import Clock from '@lucide/svelte/icons/clock';
	import Sparkles from '@lucide/svelte/icons/sparkles';
	import Repeat from '@lucide/svelte/icons/repeat';
	import Moon from '@lucide/svelte/icons/moon';
	import * as Card from '#lib/components/ui/card/index.js';
	import * as Table from '#lib/components/ui/table/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import DateRangePicker from '#lib/components/shared/DateRangePicker.svelte';
	import WeeklyCategoryChart from '#lib/components/dashboard/WeeklyCategoryChart.svelte';
	import FocusBreakdownCard from '#lib/components/stats/FocusBreakdownCard.svelte';
	import SleepTrendChart from '#lib/components/stats/SleepTrendChart.svelte';
	import ConsistencyHeatmap from '#lib/components/routines/ConsistencyHeatmap.svelte';
	import SleepLogDialog from '#lib/components/sleep/SleepLogDialog.svelte';
	import { formatDuration } from '#lib/utils/duration.js';
	import { getCategoryColor } from '#lib/utils/colors.js';
	import { getFocusMeta } from '#lib/utils/focus.js';
	import * as m from '#lib/paraglide/messages.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	let sleepDialogOpen = $state(false);

	let periodLabel = $derived.by(() => {
		if (data.stats.period === 'today') return m.common_today();
		if (data.stats.period === 'month') return m.activity_details_stats_month();
		if (data.stats.period === 'custom') {
			return data.stats.rangeStartStr === data.stats.rangeEndStr
				? data.stats.rangeStartStr
				: `${data.stats.rangeStartStr} → ${data.stats.rangeEndStr}`;
		}
		return m.stats_period_week();
	});
</script>

<svelte:head>
	<title>{m.stats_title()} · {m.app_name()}</title>
</svelte:head>

<div class="space-y-6">
	<div class="flex flex-wrap items-center justify-between gap-3">
		<div>
			<h1 class="text-2xl font-semibold tracking-tight">{m.stats_title()}</h1>
			<p class="text-sm text-muted-foreground">{m.stats_subtitle()}</p>
		</div>

		<div class="flex flex-wrap items-center gap-1.5">
			<Button
				href="/stats?period=today"
				size="sm"
				variant={data.stats.period === 'today' ? 'default' : 'outline'}
			>
				{m.common_today()}
			</Button>
			<Button
				href="/stats?period=week"
				size="sm"
				variant={data.stats.period === 'week' ? 'default' : 'outline'}
			>
				{m.stats_period_week()}
			</Button>
			<Button
				href="/stats?period=month"
				size="sm"
				variant={data.stats.period === 'month' ? 'default' : 'outline'}
			>
				{m.activity_details_stats_month()}
			</Button>
			<DateRangePicker
				from={data.stats.rangeStartStr}
				to={data.stats.rangeEndStr}
				isActive={data.stats.period === 'custom'}
				onRangeSelect={(from, to) => {
					goto(`/stats?period=custom&from=${from}&to=${to}`);
				}}
			/>
		</div>
	</div>

	<div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
		<Card.Root>
			<Card.Header class="flex flex-row items-center justify-between space-y-0 pb-2">
				<Card.Title class="text-sm font-medium text-muted-foreground">
					{m.stats_kpi_wall_clock()}
				</Card.Title>
				<Clock class="size-4 text-muted-foreground" />
			</Card.Header>
			<Card.Content>
				<p class="font-mono text-2xl font-semibold tabular-nums">
					{formatDuration(data.stats.wallClockSeconds)}
				</p>
				<p class="mt-1 text-xs text-muted-foreground">
					{m.stats_kpi_wall_clock_sub({ period: periodLabel })}
				</p>
			</Card.Content>
		</Card.Root>

		<Card.Root>
			<Card.Header class="flex flex-row items-center justify-between space-y-0 pb-2">
				<Card.Title class="text-sm font-medium text-muted-foreground">
					{m.stats_kpi_attributed()}
				</Card.Title>
				<Sparkles class="size-4 text-emerald-500" />
			</Card.Header>
			<Card.Content>
				<p class="font-mono text-2xl font-semibold tabular-nums">
					{formatDuration(data.stats.rawAttributedSeconds)}
				</p>
				<p class="mt-1 text-xs text-muted-foreground">
					{#if data.stats.multitaskedBonusSeconds > 0}
						{m.stats_kpi_multitask_overlap({
							duration: formatDuration(data.stats.multitaskedBonusSeconds)
						})}
					{:else}
						{m.stats_kpi_no_overlap()}
					{/if}
				</p>
			</Card.Content>
		</Card.Root>

		<Card.Root>
			<Card.Header class="flex flex-row items-center justify-between space-y-0 pb-2">
				<Card.Title class="text-sm font-medium text-muted-foreground">
					{m.routines_kpi_on_time()}
				</Card.Title>
				<Repeat class="size-4 text-emerald-500" />
			</Card.Header>
			<Card.Content>
				<p
					class="font-mono text-2xl font-semibold text-emerald-600 tabular-nums dark:text-emerald-400"
				>
					{data.stats.routineStats.onTimeRatePercent}%
				</p>
				<p class="mt-1 text-xs text-muted-foreground">
					{m.stats_routines_this_week({
						count: String(data.stats.routineStats.completedThisWeekCount)
					})}
				</p>
			</Card.Content>
		</Card.Root>

		<Card.Root>
			<Card.Header class="flex flex-row items-center justify-between space-y-0 pb-2">
				<Card.Title class="text-sm font-medium text-muted-foreground">
					{m.sleep_avg_7d()}
				</Card.Title>
				<Moon class="size-4 text-indigo-500" />
			</Card.Header>
			<Card.Content>
				<p class="font-mono text-2xl font-semibold tabular-nums">
					{data.stats.sleep.average7dMinutes
						? formatDuration(data.stats.sleep.average7dMinutes * 60)
						: '—'}
				</p>
				<p class="mt-1 text-xs text-muted-foreground">
					{m.stats_sleep_target_sub({
						duration: formatDuration(data.stats.sleepTargetMinutes * 60)
					})}
				</p>
			</Card.Content>
		</Card.Root>
	</div>

	<div class="grid gap-6 lg:grid-cols-3">
		<Card.Root class="lg:col-span-2">
			<Card.Header>
				<Card.Title>{m.dashboard_category_chart_title()}</Card.Title>
				<Card.Description>{m.stats_category_chart_desc({ period: periodLabel })}</Card.Description>
			</Card.Header>
			<Card.Content>
				<WeeklyCategoryChart breakdown={data.stats.categoryBreakdown} />
			</Card.Content>
		</Card.Root>

		<FocusBreakdownCard breakdown={data.stats.focusBreakdown} />
	</div>

	<div class="grid gap-6 lg:grid-cols-2">
		<Card.Root>
			<Card.Header>
				<Card.Title>{m.stats_top_activities_title({ period: periodLabel })}</Card.Title>
			</Card.Header>
			<Card.Content>
				{#if data.stats.topActivities.length === 0}
					<p class="py-8 text-center text-sm text-muted-foreground">
						{m.stats_top_activities_empty()}
					</p>
				{:else}
					<Table.Root>
						<Table.Header>
							<Table.Row>
								<Table.Head>{m.stats_col_item()}</Table.Head>
								<Table.Head>{m.activities_category()}</Table.Head>
								<Table.Head class="text-right">{m.stats_col_time()}</Table.Head>
							</Table.Row>
						</Table.Header>
						<Table.Body>
							{#each data.stats.topActivities as act (`${act.kind}:${act.id}`)}
								{@const focus = getFocusMeta(act.focusLevel)}
								{@const color = getCategoryColor(act.categoryColor)}
								<Table.Row>
									<Table.Cell>
										<div class="flex items-center gap-2">
											<a
												href={act.kind === 'ROUTINE'
													? `/routines/${act.id}`
													: `/activities/${act.id}`}
												class="inline-flex items-center gap-2 font-medium hover:underline"
											>
												<span class="size-2 rounded-full {focus.dotClass}" title={focus.label}
												></span>
												{act.name}
											</a>
											{#if act.kind === 'ROUTINE'}
												<Badge variant="secondary" class="font-normal">
													{m.active_sessions_routine_badge()}
												</Badge>
											{/if}
										</div>
									</Table.Cell>
									<Table.Cell>
										{#if act.categoryName}
											<Badge variant="outline" class="gap-1.5 font-normal {color.badgeClass}">
												<span class="size-1.5 rounded-full {color.dotClass}"></span>
												{act.categoryName}
											</Badge>
										{:else}
											<span class="text-muted-foreground">—</span>
										{/if}
									</Table.Cell>
									<Table.Cell class="text-right font-mono tabular-nums">
										{formatDuration(act.seconds)}
									</Table.Cell>
								</Table.Row>
							{/each}
						</Table.Body>
					</Table.Root>
				{/if}
			</Card.Content>
		</Card.Root>

		<Card.Root>
			<Card.Header>
				<Card.Title>{m.stats_top_todos_title({ period: periodLabel })}</Card.Title>
			</Card.Header>
			<Card.Content>
				{#if data.stats.topTodos.length === 0}
					<p class="py-8 text-center text-sm text-muted-foreground">
						{m.stats_top_todos_empty()}
					</p>
				{:else}
					<Table.Root>
						<Table.Header>
							<Table.Row>
								<Table.Head>{m.stats_col_todo()}</Table.Head>
								<Table.Head>{m.stats_col_project()}</Table.Head>
								<Table.Head class="text-right">{m.stats_col_time()}</Table.Head>
							</Table.Row>
						</Table.Header>
						<Table.Body>
							{#each data.stats.topTodos as todo (todo.id)}
								<Table.Row>
									<Table.Cell class="font-medium">
										<a href="/activities/{todo.activityId}/todos/{todo.id}" class="hover:underline">
											{todo.title}
										</a>
									</Table.Cell>
									<Table.Cell class="text-muted-foreground">
										<a href="/activities/{todo.activityId}" class="hover:underline">
											{todo.activityName}
										</a>
									</Table.Cell>
									<Table.Cell class="text-right font-mono tabular-nums">
										{formatDuration(todo.seconds)}
									</Table.Cell>
								</Table.Row>
							{/each}
						</Table.Body>
					</Table.Root>
				{/if}
			</Card.Content>
		</Card.Root>
	</div>

	<Card.Root>
		<Card.Header class="flex flex-row items-center justify-between">
			<div>
				<Card.Title>{m.stats_sleep_trend_title()}</Card.Title>
				<Card.Description>{m.stats_sleep_trend_desc()}</Card.Description>
			</div>
			<Button variant="outline" size="sm" onclick={() => (sleepDialogOpen = true)}>
				<Moon class="size-4 text-indigo-500" />
				{data.stats.sleep.todayLog ? m.sleep_edit() : m.sleep_log()}
			</Button>
		</Card.Header>
		<Card.Content>
			<SleepTrendChart
				data={data.stats.sleep.trend14Days}
				targetMinutes={data.stats.sleepTargetMinutes}
			/>
		</Card.Content>
	</Card.Root>

	<ConsistencyHeatmap
		rawCompletions={data.stats.heatmapRawCompletions}
		routines={data.stats.heatmapRoutines}
		todayStr={data.stats.todayStr}
	/>
</div>

<SleepLogDialog
	bind:open={sleepDialogOpen}
	dateStr={data.stats.todayStr}
	defaultBedTime={data.user.bedTime}
	defaultWakeTime={data.user.wakeTime}
	existing={data.stats.sleep.todayLog}
	onClose={() => (sleepDialogOpen = false)}
/>
