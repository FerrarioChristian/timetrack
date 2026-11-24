<script lang="ts">
	import { enhance } from '$app/forms';
	import ArrowLeft from '@lucide/svelte/icons/arrow-left';
	import Play from '@lucide/svelte/icons/play';
	import Square from '@lucide/svelte/icons/square';
	import Timer from '@lucide/svelte/icons/timer';
	import Plus from '@lucide/svelte/icons/plus';
	import Pencil from '@lucide/svelte/icons/pencil';
	import { toast } from 'svelte-sonner';
	import * as Card from '#lib/components/ui/card/index.js';
	import * as AlertDialog from '#lib/components/ui/alert-dialog/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import ActivityFormDialog from '#lib/components/activities/ActivityFormDialog.svelte';
	import ActivityTrendChart from '#lib/components/activities/ActivityTrendChart.svelte';
	import SessionHistoryTable from '#lib/components/activities/SessionHistoryTable.svelte';
	import ManualSessionDialog from '#lib/components/activities/ManualSessionDialog.svelte';
	import { getCategoryColor } from '#lib/utils/colors.js';
	import { formatClock, formatDuration } from '#lib/utils/duration.js';
	import { pomodoro } from '#lib/stores/pomodoro.svelte.js';
	import type { ActivitySessionRow } from '#lib/server/services/activity.service.js';
	import * as m from '#lib/paraglide/messages.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let editActivityOpen = $state(false);
	let sessionDialogOpen = $state(false);
	let editingSession = $state<ActivitySessionRow | null>(null);
	let deletingSession = $state<ActivitySessionRow | null>(null);
	let nowMs = $state(Date.now());

	let color = $derived(getCategoryColor(data.activity.categoryColor));
	let isRunning = $derived(data.activity.activeSessionStartAt !== null);
	let liveElapsed = $derived(
		data.activity.activeSessionStartAt
			? Math.max(
					0,
					Math.floor((nowMs - new Date(data.activity.activeSessionStartAt).getTime()) / 1000)
				)
			: 0
	);

	$effect(() => {
		if (!isRunning) return;
		nowMs = Date.now();
		const id = setInterval(() => {
			nowMs = Date.now();
		}, 1000);
		return () => clearInterval(id);
	});
</script>

<svelte:head>
	<title>{data.activity.name} · {m.app_name()}</title>
</svelte:head>

<div class="space-y-6">
	<div class="flex flex-wrap items-start justify-between gap-4">
		<div class="space-y-2">
			<a
				href="/activities"
				class="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground"
			>
				<ArrowLeft class="size-3.5" />
				{m.activities_title()}
			</a>
			<div class="flex flex-wrap items-center gap-2.5">
				<h1 class="text-2xl font-semibold tracking-tight">{data.activity.name}</h1>
				{#if data.activity.categoryName}
					<Badge variant="outline" class="gap-1.5 font-normal {color.badgeClass}">
						<span class="size-1.5 rounded-full {color.dotClass}"></span>
						{data.activity.categoryName}
					</Badge>
				{/if}
			</div>
			{#if data.activity.description}
				<p class="max-w-2xl text-sm text-muted-foreground">{data.activity.description}</p>
			{/if}
		</div>

		<div class="flex flex-wrap items-center gap-2">
			{#if isRunning}
				<div
					class="flex items-center gap-2 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 font-mono text-sm font-medium text-emerald-700 tabular-nums dark:text-emerald-300"
				>
					<span class="size-2 animate-pulse rounded-full bg-emerald-500"></span>
					{formatClock(liveElapsed)}
				</div>
				<form method="POST" action="?/stop" use:enhance>
					<Button type="submit" variant="destructive" size="sm">
						<Square class="size-3.5 fill-current" />
						{m.dashboard_stop_tracking()}
					</Button>
				</form>
			{:else}
				<form method="POST" action="?/start" use:enhance>
					<Button type="submit" size="sm">
						<Play class="size-3.5" />
						{m.activities_start()}
					</Button>
				</form>
				<Button
					variant="outline"
					size="sm"
					onclick={() => pomodoro.openForActivity(data.activity.id, data.activity.name)}
				>
					<Timer class="size-3.5 text-amber-500" />
					{m.activities_pomodoro()}
				</Button>
			{/if}

			<Button variant="outline" size="sm" onclick={() => (editActivityOpen = true)}>
				<Pencil class="size-3.5" />
				{m.common_edit()}
			</Button>
		</div>
	</div>

	<div class="grid gap-4 md:grid-cols-2">
		<Card.Root class="border-border/80 shadow-none">
			<Card.Header class="pb-2">
				<Card.Title class="text-sm font-medium text-muted-foreground">
					{m.activity_details_stats_week()}
				</Card.Title>
			</Card.Header>
			<Card.Content class="grid grid-cols-3 gap-3">
				<div>
					<p class="text-xs text-muted-foreground">{m.activity_details_total()}</p>
					<p class="font-mono text-lg font-semibold tabular-nums">
						{formatDuration(data.activity.stats.last7Days.totalSeconds)}
					</p>
				</div>
				<div>
					<p class="text-xs text-muted-foreground">{m.activity_details_session_avg()}</p>
					<p class="font-mono text-lg font-semibold tabular-nums">
						{formatDuration(data.activity.stats.last7Days.sessionAverageSeconds)}
					</p>
				</div>
				<div>
					<p class="text-xs text-muted-foreground">{m.activity_details_daily_avg()}</p>
					<p class="font-mono text-lg font-semibold tabular-nums">
						{formatDuration(data.activity.stats.last7Days.dailyAverageSeconds)}
					</p>
				</div>
			</Card.Content>
		</Card.Root>

		<Card.Root class="border-border/80 shadow-none">
			<Card.Header class="pb-2">
				<Card.Title class="text-sm font-medium text-muted-foreground">
					{m.activity_details_stats_month()}
				</Card.Title>
			</Card.Header>
			<Card.Content class="grid grid-cols-3 gap-3">
				<div>
					<p class="text-xs text-muted-foreground">{m.activity_details_total()}</p>
					<p class="font-mono text-lg font-semibold tabular-nums">
						{formatDuration(data.activity.stats.last30Days.totalSeconds)}
					</p>
				</div>
				<div>
					<p class="text-xs text-muted-foreground">{m.activity_details_session_avg()}</p>
					<p class="font-mono text-lg font-semibold tabular-nums">
						{formatDuration(data.activity.stats.last30Days.sessionAverageSeconds)}
					</p>
				</div>
				<div>
					<p class="text-xs text-muted-foreground">{m.activity_details_daily_avg()}</p>
					<p class="font-mono text-lg font-semibold tabular-nums">
						{formatDuration(data.activity.stats.last30Days.dailyAverageSeconds)}
					</p>
				</div>
			</Card.Content>
		</Card.Root>
	</div>

	<Card.Root class="border-border/80 shadow-none">
		<Card.Header class="pb-2">
			<Card.Title class="text-sm font-medium">{m.activity_details_trend_title()}</Card.Title>
		</Card.Header>
		<Card.Content>
			<ActivityTrendChart
				data={data.activity.stats.dailyTrend14Days}
				categoryColor={data.activity.categoryColor}
			/>
		</Card.Content>
	</Card.Root>

	<Card.Root class="border-border/80 shadow-none">
		<Card.Header class="flex flex-row items-center justify-between gap-2 pb-3">
			<Card.Title class="text-base font-medium">{m.activity_details_sessions_title()}</Card.Title>
			<Button
				size="sm"
				variant="outline"
				onclick={() => {
					editingSession = null;
					sessionDialogOpen = true;
				}}
			>
				<Plus class="size-3.5" />
				{m.activity_details_add_session()}
			</Button>
		</Card.Header>
		<Card.Content class="p-0">
			<SessionHistoryTable
				sessions={data.activity.sessions}
				{nowMs}
				onEdit={(s) => {
					editingSession = s;
					sessionDialogOpen = true;
				}}
				onDelete={(s) => (deletingSession = s)}
			/>
		</Card.Content>
	</Card.Root>
</div>

<ActivityFormDialog
	bind:open={editActivityOpen}
	categories={data.categories}
	editing={data.activity}
	onClose={() => (editActivityOpen = false)}
/>

<ManualSessionDialog
	bind:open={sessionDialogOpen}
	editing={editingSession}
	onClose={() => {
		sessionDialogOpen = false;
		editingSession = null;
	}}
/>

<AlertDialog.Root
	open={deletingSession !== null}
	onOpenChange={(v) => {
		if (!v) deletingSession = null;
	}}
>
	<AlertDialog.Content>
		<AlertDialog.Header>
			<AlertDialog.Title>Delete session?</AlertDialog.Title>
			<AlertDialog.Description>
				This recorded session will be permanently removed from your statistics.
			</AlertDialog.Description>
		</AlertDialog.Header>
		<AlertDialog.Footer>
			<AlertDialog.Cancel>{m.common_cancel()}</AlertDialog.Cancel>
			<form
				method="POST"
				action="?/deleteSession"
				use:enhance={() => {
					return async ({ result, update }) => {
						deletingSession = null;
						if (result.type === 'success') toast.success('Session deleted');
						await update();
					};
				}}
			>
				<input type="hidden" name="sessionId" value={deletingSession?.id ?? ''} />
				<AlertDialog.Action type="submit" class="bg-destructive text-white hover:bg-destructive/90">
					{m.common_delete()}
				</AlertDialog.Action>
			</form>
		</AlertDialog.Footer>
	</AlertDialog.Content>
</AlertDialog.Root>
