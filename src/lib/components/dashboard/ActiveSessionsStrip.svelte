<script lang="ts">
	import Square from '@lucide/svelte/icons/square';
	import Timer from '@lucide/svelte/icons/timer';
	import Check from '@lucide/svelte/icons/check';
	import X from '@lucide/svelte/icons/x';
	import * as Card from '#lib/components/ui/card/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { formatClock, formatMinSec } from '#lib/utils/duration.js';
	import { getCategoryColor } from '#lib/utils/colors.js';
	import { getFocusMeta } from '#lib/utils/focus.js';
	import { pomodoro } from '#lib/stores/pomodoro.svelte.js';
	import { routineTimer } from '#lib/stores/routine-timer.svelte.js';
	import { timerFlow } from '#lib/stores/timer-flow.svelte.js';
	import type { ActiveSessionView } from '#lib/server/services/session.service.js';
	import * as m from '#lib/paraglide/messages.js';

	interface Props {
		sessions: ActiveSessionView[];
	}

	let { sessions }: Props = $props();
	let nowMs = $state(Date.now());

	let totalActiveCount = $derived(sessions.length + routineTimer.activeTimers.length);

	$effect(() => {
		if (sessions.length === 0) return;
		nowMs = Date.now();
		const id = setInterval(() => {
			nowMs = Date.now();
		}, 1000);
		return () => clearInterval(id);
	});
</script>

{#if totalActiveCount > 0}
	<section class="space-y-1.5">
		<div class="flex items-center gap-1.5">
			<span class="size-1.5 animate-pulse rounded-full bg-emerald-500"></span>
			<h2 class="text-xs font-medium tracking-wide text-muted-foreground uppercase">
				{m.dashboard_active_sessions()}
			</h2>
		</div>

		<div class="grid gap-2 md:grid-cols-2 lg:grid-cols-3">
			{#each sessions as s (s.id)}
				{@const color = getCategoryColor(s.categoryColor)}
				{@const focus = getFocusMeta(s.focusLevel)}
				{@const elapsed = Math.max(0, Math.floor((nowMs - new Date(s.startAt).getTime()) / 1000))}
				<Card.Root class="gap-0 bg-emerald-500/5 py-0 ring-emerald-500/35">
					<Card.Content class="flex items-center justify-between gap-2.5 px-3.5 py-2">
						<div class="min-w-0 flex-1">
							<div class="flex items-center gap-1.5">
								<span class="size-1.5 shrink-0 rounded-full {focus.dotClass}" title={focus.label}
								></span>
								<a
									href="/activities/{s.activityId}"
									class="truncate text-sm font-medium hover:underline"
								>
									{s.activityName}
								</a>
								{#if s.categoryName}
									<Badge
										variant="outline"
										class="hidden h-4.5 px-1.5 text-[11px] font-normal sm:inline-flex {color.badgeClass}"
									>
										{s.categoryName}
									</Badge>
								{/if}
							</div>
							<div class="mt-0.5 flex items-center gap-2 text-xs">
								<span class="font-semibold text-emerald-700 tabular-nums dark:text-emerald-300">
									{formatClock(elapsed)}
								</span>
								{#if pomodoro.isTrackingActivity(s.activityId)}
									<button
										type="button"
										onclick={() => (pomodoro.open = true)}
										class="inline-flex items-center gap-1 rounded-md bg-amber-500/15 px-1.5 py-0.5 text-[11px] font-medium text-amber-700 tabular-nums hover:bg-amber-500/25 dark:text-amber-300"
										title="Open Pomodoro countdown"
									>
										<Timer class="size-3" />
										{formatMinSec(pomodoro.remainingSeconds)} left
									</button>
								{/if}
								{#if s.todoTitle}
									<span class="truncate text-muted-foreground">· {s.todoTitle}</span>
								{/if}
							</div>
						</div>

						<Button
							variant="destructive"
							size="xs"
							disabled={timerFlow.busy}
							onclick={() => timerFlow.requestStop(s)}
						>
							<Square class="size-2.5 fill-current" />
							{m.activities_stop()}
						</Button>
					</Card.Content>
				</Card.Root>
			{/each}

			{#each routineTimer.activeTimers as rt (rt.routineId)}
				{@const focus = getFocusMeta(rt.focusLevel)}
				{@const elapsed = routineTimer.getElapsedSeconds(rt)}
				{@const remaining = routineTimer.getRemainingSeconds(rt)}
				{@const doneSteps = rt.checklistItems.filter((c) => Boolean(rt.checkedMap[c.id])).length}
				{@const isPausedOrDone = rt.status !== 'running'}
				<Card.Root
					class="gap-0 py-0 {rt.status === 'completed'
						? 'bg-amber-500/5 ring-amber-500/40'
						: isPausedOrDone
							? 'bg-muted/30 ring-border'
							: 'bg-emerald-500/5 ring-emerald-500/35'}"
				>
					<Card.Content class="flex items-center justify-between gap-2 px-3.5 py-2">
						<div class="min-w-0 flex-1">
							<div class="flex items-center gap-1.5">
								<span class="size-1.5 shrink-0 rounded-full {focus.dotClass}" title={focus.label}
								></span>
								<button
									type="button"
									onclick={() => routineTimer.openActiveById(rt.routineId)}
									class="truncate text-left text-sm font-medium hover:underline"
									title="Open routine timer"
								>
									{rt.routineName}
								</button>
								<Badge
									variant="outline"
									class="hidden h-4.5 shrink-0 px-1.5 text-[11px] font-normal text-muted-foreground sm:inline-flex"
								>
									Routine
								</Badge>
							</div>
							<div class="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs">
								<button
									type="button"
									onclick={() => routineTimer.openActiveById(rt.routineId)}
									class="font-semibold tabular-nums hover:underline {rt.status === 'running'
										? 'text-emerald-700 dark:text-emerald-300'
										: 'text-muted-foreground'}"
								>
									{formatClock(elapsed)}
								</button>
								{#if rt.mode === 'countdown'}
									<button
										type="button"
										onclick={() => routineTimer.openActiveById(rt.routineId)}
										class="inline-flex items-center gap-1 rounded-md bg-amber-500/15 px-1.5 py-0.5 text-[11px] font-medium text-amber-700 tabular-nums hover:bg-amber-500/25 dark:text-amber-300"
										title="Open routine countdown"
									>
										<Timer class="size-3" />
										{rt.status === 'completed' ? "Time's up" : `${formatMinSec(remaining)} left`}
									</button>
								{:else if rt.status === 'paused'}
									<span class="text-[11px] text-muted-foreground">· Paused</span>
								{/if}
								{#if rt.checklistItems.length > 0}
									<span class="text-[11px] text-muted-foreground tabular-nums">
										· {doneSteps}/{rt.checklistItems.length}
									</span>
								{:else if rt.activityName}
									<span class="truncate text-muted-foreground">· {rt.activityName}</span>
								{/if}
							</div>
						</div>

						<div class="flex shrink-0 items-center gap-1">
							<Button
								size="xs"
								class="bg-emerald-600 text-white hover:bg-emerald-700"
								disabled={routineTimer.completingId === rt.routineId}
								onclick={() => routineTimer.complete(rt.routineId)}
							>
								<Check class="size-3" />
								{m.routines_quick_complete()}
							</Button>
							<Button
								variant="ghost"
								size="icon-xs"
								class="text-muted-foreground hover:text-destructive"
								disabled={routineTimer.completingId === rt.routineId}
								onclick={() => routineTimer.discard(rt.routineId)}
								title="Discard timer"
								aria-label="Discard timer"
							>
								<X class="size-3.5" />
							</Button>
						</div>
					</Card.Content>
				</Card.Root>
			{/each}
		</div>
	</section>
{/if}
