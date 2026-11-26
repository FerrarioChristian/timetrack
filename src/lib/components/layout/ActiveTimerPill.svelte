<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import Square from '@lucide/svelte/icons/square';
	import Timer from '@lucide/svelte/icons/timer';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import { toast } from 'svelte-sonner';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Popover from '#lib/components/ui/popover/index.js';
	import { formatClock, formatMinSec } from '#lib/utils/duration.js';
	import { getCategoryColor } from '#lib/utils/colors.js';
	import { pomodoro } from '#lib/stores/pomodoro.svelte.js';
	import type { ActiveSessionView } from '#lib/server/services/session.service.js';
	import * as m from '#lib/paraglide/messages.js';

	interface Props {
		activeSessions: ActiveSessionView[];
	}

	let { activeSessions }: Props = $props();
	let nowMs = $state(Date.now());
	let stoppingId = $state<string | null>(null);

	$effect(() => {
		if (activeSessions.length === 0) return;
		nowMs = Date.now();
		const id = setInterval(() => {
			nowMs = Date.now();
		}, 1000);
		return () => clearInterval(id);
	});

	function getElapsedSeconds(startAtIso: string): number {
		return Math.max(0, Math.floor((nowMs - new Date(startAtIso).getTime()) / 1000));
	}

	async function stopSession(activityId: string, activityName: string) {
		if (stoppingId) return;
		stoppingId = activityId;
		try {
			const res = await fetch(`/api/sessions/${activityId}/stop`, { method: 'POST' });
			if (res.ok) {
				toast.success(`Stopped session: ${activityName}`);
				await invalidateAll();
			} else {
				toast.error('Could not stop session');
			}
		} finally {
			stoppingId = null;
		}
	}
</script>

<div class="flex items-center gap-2">
	{#if pomodoro.isActive}
		<Button
			variant="outline"
			size="sm"
			onclick={() => (pomodoro.open = true)}
			class="h-8 gap-2 border-amber-500/40 bg-amber-500/10 px-2.5 text-xs font-medium text-amber-700 hover:bg-amber-500/15 dark:text-amber-300"
		>
			<Timer class="size-3.5 {pomodoro.status === 'running' ? 'animate-pulse' : ''}" />
			<span class="hidden max-w-28 truncate sm:inline">{pomodoro.activityName}</span>
			<span class="font-mono tabular-nums">{formatMinSec(pomodoro.remainingSeconds)}</span>
		</Button>
	{/if}

	{#if activeSessions.length === 1}
		{@const s = activeSessions[0]}
		<div
			class="flex h-8 items-center gap-2 rounded-md border border-emerald-500/30 bg-emerald-500/10 pr-1 pl-2.5 text-xs text-emerald-700 dark:text-emerald-300"
		>
			<span class="relative flex size-2 shrink-0">
				<span
					class="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-75"
				></span>
				<span class="relative inline-flex size-2 rounded-full bg-emerald-500"></span>
			</span>
			<a
				href="/activities/{s.activityId}"
				class="max-w-32 truncate font-medium hover:underline sm:max-w-44"
			>
				{s.activityName}
			</a>
			<span class="font-mono font-medium tabular-nums">
				{formatClock(getElapsedSeconds(s.startAt))}
			</span>
			<Button
				variant="ghost"
				size="icon-sm"
				class="size-6 text-emerald-700 hover:bg-destructive/15 hover:text-destructive dark:text-emerald-300"
				disabled={stoppingId === s.activityId}
				onclick={() => stopSession(s.activityId, s.activityName)}
				aria-label={m.dashboard_stop_tracking()}
			>
				<Square class="size-3 fill-current" />
			</Button>
		</div>
	{:else if activeSessions.length > 1}
		<Popover.Root>
			<Popover.Trigger>
				{#snippet child({ props })}
					<Button
						{...props}
						variant="outline"
						size="sm"
						class="h-8 gap-2 border-emerald-500/30 bg-emerald-500/10 px-2.5 text-xs font-medium text-emerald-700 hover:bg-emerald-500/15 dark:text-emerald-300"
					>
						<span class="size-2 animate-pulse rounded-full bg-emerald-500"></span>
						<span>{m.timer_pill_multiple({ count: String(activeSessions.length) })}</span>
						<ChevronDown class="size-3.5 opacity-70" />
					</Button>
				{/snippet}
			</Popover.Trigger>
			<Popover.Content align="end" class="w-80 p-2">
				<div class="space-y-1">
					{#each activeSessions as s (s.id)}
						{@const color = getCategoryColor(s.categoryColor)}
						<div
							class="flex items-center justify-between gap-2 rounded-md px-2 py-1.5 hover:bg-muted/60"
						>
							<div class="min-w-0 flex-1">
								<a
									href="/activities/{s.activityId}"
									class="flex items-center gap-1.5 truncate text-sm font-medium hover:underline"
								>
									<span class="size-2 shrink-0 rounded-full {color.dotClass}"></span>
									<span class="truncate">{s.activityName}</span>
								</a>
								<p class="font-mono text-xs text-muted-foreground tabular-nums">
									{formatClock(getElapsedSeconds(s.startAt))}
								</p>
							</div>
							<Button
								variant="destructive"
								size="sm"
								disabled={stoppingId === s.activityId}
								onclick={() => stopSession(s.activityId, s.activityName)}
							>
								<Square class="size-3 fill-current" />
								{m.activities_stop()}
							</Button>
						</div>
					{/each}
				</div>
			</Popover.Content>
		</Popover.Root>
	{/if}
</div>
