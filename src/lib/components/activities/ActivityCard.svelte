<script lang="ts">
	import { enhance } from '$app/forms';
	import Play from '@lucide/svelte/icons/play';
	import Square from '@lucide/svelte/icons/square';
	import Timer from '@lucide/svelte/icons/timer';
	import Ellipsis from '@lucide/svelte/icons/ellipsis';
	import Pencil from '@lucide/svelte/icons/pencil';
	import Archive from '@lucide/svelte/icons/archive';
	import ArchiveRestore from '@lucide/svelte/icons/archive-restore';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import ArrowUpRight from '@lucide/svelte/icons/arrow-up-right';
	import { toast } from 'svelte-sonner';
	import * as Card from '#lib/components/ui/card/index.js';
	import * as DropdownMenu from '#lib/components/ui/dropdown-menu/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { getCategoryColor } from '#lib/utils/colors.js';
	import { formatClock, formatDuration } from '#lib/utils/duration.js';
	import { pomodoro } from '#lib/stores/pomodoro.svelte.js';
	import type { ActivitySummaryItem } from '#lib/server/services/activity.service.js';
	import * as m from '#lib/paraglide/messages.js';

	interface Props {
		activity: ActivitySummaryItem;
		nowMs: number;
		onEdit: (activity: ActivitySummaryItem) => void;
		onDelete: (activity: ActivitySummaryItem) => void;
	}

	let { activity, nowMs, onEdit, onDelete }: Props = $props();

	let color = $derived(getCategoryColor(activity.categoryColor));
	let isRunning = $derived(activity.activeSessionStartAt !== null);
	let liveElapsed = $derived(
		activity.activeSessionStartAt
			? Math.max(0, Math.floor((nowMs - new Date(activity.activeSessionStartAt).getTime()) / 1000))
			: 0
	);
</script>

<Card.Root
	class="group flex flex-col justify-between {isRunning
		? 'ring-emerald-500/50'
		: ''} {activity.archivedAt ? 'opacity-70' : ''}"
>
	<Card.Header>
		<div class="flex items-start justify-between gap-2">
			<div class="min-w-0 flex-1 space-y-2">
				<Card.Title class="text-base">
					<a
						href="/activities/{activity.id}"
						class="inline-flex items-center gap-1.5 hover:underline"
					>
						<span class="truncate">{activity.name}</span>
						<ArrowUpRight
							class="size-4 shrink-0 opacity-0 transition-opacity group-hover:opacity-60"
						/>
					</a>
				</Card.Title>
				<div class="flex flex-wrap items-center gap-1.5">
					{#if activity.categoryName}
						<Badge variant="outline" class="gap-1.5 font-normal {color.badgeClass}">
							<span class="size-1.5 rounded-full {color.dotClass}"></span>
							{activity.categoryName}
						</Badge>
					{:else}
						<Badge variant="outline" class="font-normal text-muted-foreground">
							{m.common_uncategorized()}
						</Badge>
					{/if}
					{#if activity.archivedAt}
						<Badge variant="secondary">Archived</Badge>
					{/if}
				</div>
			</div>

			<DropdownMenu.Root>
				<DropdownMenu.Trigger>
					{#snippet child({ props })}
						<Button {...props} variant="ghost" size="icon-sm" class="text-muted-foreground">
							<Ellipsis class="size-4" />
						</Button>
					{/snippet}
				</DropdownMenu.Trigger>
				<DropdownMenu.Content align="end" class="w-40">
					<DropdownMenu.Item onclick={() => onEdit(activity)}>
						<Pencil class="size-4" />
						{m.common_edit()}
					</DropdownMenu.Item>
					<form
						method="POST"
						action={activity.archivedAt ? '?/restore' : '?/archive'}
						use:enhance={() => {
							return async ({ result, update }) => {
								if (result.type === 'success') {
									toast.success(activity.archivedAt ? 'Activity restored' : 'Activity archived');
								}
								await update();
							};
						}}
					>
						<input type="hidden" name="id" value={activity.id} />
						<button type="submit" class="w-full">
							<DropdownMenu.Item>
								{#if activity.archivedAt}
									<ArchiveRestore class="size-4" />
									{m.common_restore()}
								{:else}
									<Archive class="size-4" />
									{m.common_archive()}
								{/if}
							</DropdownMenu.Item>
						</button>
					</form>
					<DropdownMenu.Separator />
					<DropdownMenu.Item
						class="text-destructive focus:text-destructive"
						onclick={() => onDelete(activity)}
					>
						<Trash2 class="size-4" />
						{m.common_delete()}
					</DropdownMenu.Item>
				</DropdownMenu.Content>
			</DropdownMenu.Root>
		</div>

		{#if activity.description}
			<Card.Description class="line-clamp-2 pt-1">{activity.description}</Card.Description>
		{/if}
	</Card.Header>

	<Card.Content>
		{#if isRunning}
			<div
				class="flex items-center justify-between rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5"
			>
				<span
					class="flex items-center gap-2 text-sm font-medium text-emerald-700 dark:text-emerald-300"
				>
					<span class="size-2 animate-pulse rounded-full bg-emerald-500"></span>
					{m.activity_details_running()}
				</span>
				<span
					class="font-mono text-base font-semibold text-emerald-700 tabular-nums dark:text-emerald-300"
				>
					{formatClock(liveElapsed)}
				</span>
			</div>
		{:else}
			<div class="grid grid-cols-2 gap-3 rounded-lg bg-muted/50 px-3.5 py-2.5 text-sm">
				<div>
					<p class="text-muted-foreground">{m.activities_total_week()}</p>
					<p class="font-mono font-medium tabular-nums">{formatDuration(activity.weekSeconds)}</p>
				</div>
				<div>
					<p class="text-muted-foreground">{m.activities_total_all()}</p>
					<p class="font-mono font-medium tabular-nums">{formatDuration(activity.totalSeconds)}</p>
				</div>
			</div>
		{/if}
	</Card.Content>

	{#if !activity.archivedAt}
		<Card.Footer class="gap-2 border-t">
			{#if isRunning}
				<form
					method="POST"
					action="?/stop"
					use:enhance={() => {
						return async ({ result, update }) => {
							if (result.type === 'success') toast.success(`Stopped ${activity.name}`);
							await update();
						};
					}}
					class="w-full"
				>
					<input type="hidden" name="activityId" value={activity.id} />
					<Button type="submit" variant="destructive" class="w-full">
						<Square class="size-4 fill-current" />
						{m.dashboard_stop_tracking()}
					</Button>
				</form>
			{:else}
				<form
					method="POST"
					action="?/start"
					use:enhance={() => {
						return async ({ result, update }) => {
							if (result.type === 'success') toast.success(`Tracking ${activity.name}`);
							await update();
						};
					}}
					class="flex-1"
				>
					<input type="hidden" name="activityId" value={activity.id} />
					<Button type="submit" class="w-full">
						<Play class="size-4" />
						{m.activities_start()}
					</Button>
				</form>
				<Button
					type="button"
					variant="outline"
					class="flex-1"
					onclick={() => pomodoro.openForActivity(activity.id, activity.name)}
				>
					<Timer class="size-4 text-amber-500" />
					{m.activities_pomodoro()}
				</Button>
			{/if}
		</Card.Footer>
	{/if}
</Card.Root>
