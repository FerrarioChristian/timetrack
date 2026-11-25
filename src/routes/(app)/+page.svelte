<script lang="ts">
	import { enhance } from '$app/forms';
	import Play from '@lucide/svelte/icons/play';
	import Square from '@lucide/svelte/icons/square';
	import CalendarDays from '@lucide/svelte/icons/calendar-days';
	import { toast } from 'svelte-sonner';
	import * as Card from '#lib/components/ui/card/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import KpiGrid from '#lib/components/dashboard/KpiGrid.svelte';
	import ActiveSessionsStrip from '#lib/components/dashboard/ActiveSessionsStrip.svelte';
	import WeeklyCategoryChart from '#lib/components/dashboard/WeeklyCategoryChart.svelte';
	import TodayRoutinesPreview from '#lib/components/dashboard/TodayRoutinesPreview.svelte';
	import { getCategoryColor } from '#lib/utils/colors.js';
	import * as m from '#lib/paraglide/messages.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title>{m.dashboard_title()} · {m.app_name()}</title>
</svelte:head>

<div class="space-y-6">
	<div class="flex flex-wrap items-center justify-between gap-3">
		<div>
			<h1 class="text-2xl font-semibold tracking-tight">{m.dashboard_title()}</h1>
			<p class="text-sm text-muted-foreground">{m.dashboard_subtitle()}</p>
		</div>
		<Button href="/calendar" variant="outline" size="sm">
			<CalendarDays class="size-4" />
			{m.nav_calendar()}
		</Button>
	</div>

	<KpiGrid
		totalSecondsToday={data.overview.stats.totalSecondsToday}
		totalSecondsThisWeek={data.overview.stats.totalSecondsThisWeek}
		routineSummary={data.overview.routineSummary}
	/>

	<ActiveSessionsStrip sessions={data.overview.activeSessions} />

	<div class="grid gap-6 lg:grid-cols-3">
		<Card.Root class="border-border/80 shadow-none lg:col-span-2">
			<Card.Header class="pb-2">
				<Card.Title class="text-base font-medium">{m.dashboard_category_chart_title()}</Card.Title>
				<Card.Description class="text-xs">{m.dashboard_category_chart_subtitle()}</Card.Description>
			</Card.Header>
			<Card.Content>
				<WeeklyCategoryChart breakdown={data.overview.stats.categoryBreakdown} />
			</Card.Content>
		</Card.Root>

		<Card.Root class="border-border/80 shadow-none">
			<Card.Header class="pb-3">
				<Card.Title class="text-base font-medium">{m.dashboard_today_routines_title()}</Card.Title>
			</Card.Header>
			<Card.Content>
				<TodayRoutinesPreview routines={data.overview.dueRoutines} />
			</Card.Content>
		</Card.Root>
	</div>

	{#if data.overview.quickActivities.length > 0}
		<Card.Root class="border-border/80 shadow-none">
			<Card.Header class="flex flex-row items-center justify-between pb-3">
				<Card.Title class="text-sm font-medium text-muted-foreground">
					{m.dashboard_quick_start()}
				</Card.Title>
				<Button href="/activities" variant="ghost" size="xs">View all</Button>
			</Card.Header>
			<Card.Content class="flex flex-wrap gap-2">
				{#each data.overview.quickActivities as act (act.id)}
					{@const token = getCategoryColor(act.categoryColor)}
					<form
						method="POST"
						action={act.isRunning ? '?/stopSession' : '?/startSession'}
						use:enhance={() => {
							return async ({ result, update }) => {
								if (result.type === 'success') {
									toast.success(act.isRunning ? `Stopped ${act.name}` : `Tracking ${act.name}`);
								}
								await update();
							};
						}}
					>
						<input type="hidden" name="activityId" value={act.id} />
						<Button
							type="submit"
							size="sm"
							variant={act.isRunning ? 'destructive' : 'outline'}
							class="gap-2"
						>
							<span
								class="size-2 rounded-full {act.isRunning
									? 'animate-pulse bg-white'
									: token.dotClass}"
							></span>
							<span>{act.name}</span>
							{#if act.isRunning}
								<Square class="size-3 fill-current" />
							{:else}
								<Play class="size-3" />
							{/if}
						</Button>
					</form>
				{/each}
			</Card.Content>
		</Card.Root>
	{/if}
</div>
