<script lang="ts">
	import Square from '@lucide/svelte/icons/square';
	import Check from '@lucide/svelte/icons/check';
	import Timer from '@lucide/svelte/icons/timer';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Popover from '#lib/components/ui/popover/index.js';
	import { formatClock, formatMinSec } from '#lib/utils/duration.js';
	import { getFocusMeta } from '#lib/utils/focus.js';
	import { pomodoro } from '#lib/stores/pomodoro.svelte.js';
	import { routineTimer } from '#lib/stores/routine-timer.svelte.js';
	import { timerFlow } from '#lib/stores/timer-flow.svelte.js';
	import type { ActiveSessionView } from '#lib/server/services/session.service.js';
	import * as m from '#lib/paraglide/messages.js';

	interface Props {
		activeSessions: ActiveSessionView[];
	}

	let { activeSessions }: Props = $props();
	let nowMs = $state(Date.now());

	let totalActiveCount = $derived(activeSessions.length + routineTimer.activeTimers.length);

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
</script>

<div class="flex items-center gap-2">
	{#if totalActiveCount === 1 && activeSessions.length === 1}
		{@const s = activeSessions[0]}
		{@const focus = getFocusMeta(s.focusLevel)}
		<div
			class="flex h-8 items-center gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 pr-1 pl-3 text-xs text-emerald-700 dark:text-emerald-300"
		>
			<span class="relative flex size-2 shrink-0" title={focus.label}>
				<span
					class="absolute inline-flex h-full w-full animate-ping rounded-full {focus.dotClass} opacity-75"
				></span>
				<span class="relative inline-flex size-2 rounded-full {focus.dotClass}"></span>
			</span>
			<a
				href="/activities/{s.activityId}"
				class="max-w-32 truncate font-medium hover:underline sm:max-w-48"
			>
				{s.activityName}
				{#if s.todoTitle}
					<span class="font-normal opacity-80">· {s.todoTitle}</span>
				{/if}
			</a>
			<span class="font-medium tabular-nums">
				{formatClock(getElapsedSeconds(s.startAt))}
			</span>
			{#if pomodoro.isTrackingActivity(s.activityId)}
				<button
					type="button"
					onclick={() => (pomodoro.open = true)}
					class="inline-flex items-center gap-1 rounded-xl bg-amber-500/20 px-1.5 py-0.5 text-[11px] font-medium text-amber-700 tabular-nums hover:bg-amber-500/30 dark:text-amber-300"
					title="Open Pomodoro countdown"
				>
					<Timer class="size-3" />
					{formatMinSec(pomodoro.remainingSeconds)}
				</button>
			{/if}
			<Button
				variant="ghost"
				size="icon-xs"
				class="text-emerald-700 hover:bg-destructive/15 hover:text-destructive dark:text-emerald-300"
				disabled={timerFlow.busy}
				onclick={() => timerFlow.requestStop(s)}
				aria-label={m.dashboard_stop_tracking()}
			>
				<Square class="size-3 fill-current" />
			</Button>
		</div>
	{:else if totalActiveCount === 1 && routineTimer.activeTimers.length === 1}
		{@const rt = routineTimer.activeTimers[0]}
		{@const focus = getFocusMeta(rt.focusLevel)}
		{@const elapsed = routineTimer.getElapsedSeconds(rt)}
		{@const remaining = routineTimer.getRemainingSeconds(rt)}
		<div
			class="flex h-8 items-center gap-2 rounded-2xl border pr-1 pl-3 text-xs {rt.status ===
			'completed'
				? 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300'
				: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'}"
		>
			<span class="relative flex size-2 shrink-0" title={focus.label}>
				{#if rt.status === 'running'}
					<span
						class="absolute inline-flex h-full w-full animate-ping rounded-full {focus.dotClass} opacity-75"
					></span>
				{/if}
				<span class="relative inline-flex size-2 rounded-full {focus.dotClass}"></span>
			</span>
			<button
				type="button"
				onclick={() => routineTimer.openActiveById(rt.routineId)}
				class="max-w-32 truncate font-medium hover:underline sm:max-w-48"
				title="Open routine timer"
			>
				{rt.routineName}
			</button>
			<button
				type="button"
				onclick={() => routineTimer.openActiveById(rt.routineId)}
				class="font-medium tabular-nums"
			>
				{formatClock(elapsed)}
			</button>
			{#if rt.mode === 'countdown'}
				<button
					type="button"
					onclick={() => routineTimer.openActiveById(rt.routineId)}
					class="inline-flex items-center gap-1 rounded-xl bg-amber-500/20 px-1.5 py-0.5 text-[11px] font-medium text-amber-700 tabular-nums hover:bg-amber-500/30 dark:text-amber-300"
					title="Open routine countdown"
				>
					<Timer class="size-3" />
					{rt.status === 'completed' ? 'Done' : formatMinSec(remaining)}
				</button>
			{:else if rt.status === 'paused'}
				<span class="text-[11px] opacity-80">Paused</span>
			{/if}
			<Button
				variant="ghost"
				size="icon-xs"
				class="text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300"
				disabled={routineTimer.completingId === rt.routineId}
				onclick={() => routineTimer.complete(rt.routineId)}
				aria-label={m.routines_quick_complete()}
				title={m.routines_quick_complete()}
			>
				<Check class="size-3.5" />
			</Button>
		</div>
	{:else if totalActiveCount > 1}
		<Popover.Root>
			<Popover.Trigger>
				{#snippet child({ props })}
					<Button
						{...props}
						variant="outline"
						class="gap-2 border-emerald-500/30 bg-emerald-500/10 text-xs font-medium text-emerald-700 hover:bg-emerald-500/15 dark:text-emerald-300"
					>
						<span class="size-2 animate-pulse rounded-full bg-emerald-500"></span>
						<span>{m.timer_pill_multiple({ count: String(totalActiveCount) })}</span>
						<ChevronDown class="size-3.5 opacity-70" />
					</Button>
				{/snippet}
			</Popover.Trigger>
			<Popover.Content align="end" class="w-80 p-2">
				<div class="space-y-1">
					{#each activeSessions as s (s.id)}
						{@const focus = getFocusMeta(s.focusLevel)}
						<div
							class="flex items-center justify-between gap-2 rounded-xl px-2 py-1.5 hover:bg-muted/60"
						>
							<div class="min-w-0 flex-1">
								<a
									href="/activities/{s.activityId}"
									class="flex items-center gap-1.5 truncate text-sm font-medium hover:underline"
								>
									<span class="size-2 shrink-0 rounded-full {focus.dotClass}"></span>
									<span class="truncate">{s.activityName}</span>
								</a>
								{#if s.todoTitle}
									<p class="truncate text-xs text-muted-foreground">{s.todoTitle}</p>
								{/if}
								<p class="text-xs text-muted-foreground tabular-nums">
									{formatClock(getElapsedSeconds(s.startAt))}
								</p>
							</div>
							<Button
								variant="destructive"
								size="sm"
								disabled={timerFlow.busy}
								onclick={() => timerFlow.requestStop(s)}
							>
								<Square class="size-3 fill-current" />
								{m.activities_stop()}
							</Button>
						</div>
					{/each}

					{#each routineTimer.activeTimers as rt (rt.routineId)}
						{@const focus = getFocusMeta(rt.focusLevel)}
						{@const elapsed = routineTimer.getElapsedSeconds(rt)}
						{@const remaining = routineTimer.getRemainingSeconds(rt)}
						<div
							class="flex items-center justify-between gap-2 rounded-xl px-2 py-1.5 hover:bg-muted/60"
						>
							<div class="min-w-0 flex-1">
								<button
									type="button"
									onclick={() => routineTimer.openActiveById(rt.routineId)}
									class="flex w-full items-center gap-1.5 truncate text-left text-sm font-medium hover:underline"
								>
									<span class="size-2 shrink-0 rounded-full {focus.dotClass}"></span>
									<span class="truncate">{rt.routineName}</span>
								</button>
								<p class="text-xs text-muted-foreground tabular-nums">
									Routine · {formatClock(elapsed)}
									{#if rt.mode === 'countdown'}
										· {rt.status === 'completed' ? "Time's up" : `${formatMinSec(remaining)} left`}
									{:else if rt.status === 'paused'}
										· Paused
									{/if}
								</p>
							</div>
							<Button
								size="sm"
								class="bg-emerald-600 text-white hover:bg-emerald-700"
								disabled={routineTimer.completingId === rt.routineId}
								onclick={() => routineTimer.complete(rt.routineId)}
							>
								<Check class="size-3.5" />
								{m.routines_quick_complete()}
							</Button>
						</div>
					{/each}
				</div>
			</Popover.Content>
		</Popover.Root>
	{/if}
</div>
