<script lang="ts">
	import Play from '@lucide/svelte/icons/play';
	import Pause from '@lucide/svelte/icons/pause';
	import Plus from '@lucide/svelte/icons/plus';
	import RotateCcw from '@lucide/svelte/icons/rotate-ccw';
	import Check from '@lucide/svelte/icons/check';
	import Link2 from '@lucide/svelte/icons/link-2';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import * as Tabs from '#lib/components/ui/tabs/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Checkbox } from '#lib/components/ui/checkbox/index.js';
	import { formatClock, formatMinSec } from '#lib/utils/duration.js';
	import { routineTimer } from '#lib/stores/routine-timer.svelte.js';
	import * as m from '#lib/paraglide/messages.js';

	const RADIUS = 52;
	const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

	let routine = $derived(routineTimer.dialogRoutine);
	let active = $derived(routineTimer.selectedActiveTimer);
	let mode = $derived(active ? active.mode : routineTimer.draftMode);
	let checkedMap = $derived(active ? active.checkedMap : routineTimer.draftCheckedMap);
	let targetSeconds = $derived(
		active ? active.targetSeconds : Math.max(1, routine?.estimatedMinutes ?? 5) * 60
	);
	let elapsedSeconds = $derived(active ? routineTimer.getElapsedSeconds(active) : 0);
	let displaySeconds = $derived(
		mode === 'countdown' ? Math.max(0, targetSeconds - elapsedSeconds) : elapsedSeconds
	);
	let progressRatio = $derived(
		mode === 'countdown'
			? Math.min(1, elapsedSeconds / Math.max(1, targetSeconds))
			: (elapsedSeconds % 60) / 60
	);
	let dashOffset = $derived(CIRCUMFERENCE * (1 - progressRatio));
	let targetMinutesLabel = $derived(Math.max(1, Math.round(targetSeconds / 60)));
	let submitting = $derived(routine !== null && routineTimer.completingId === routine.id);
	let formattedClock = $derived(
		displaySeconds >= 3600 ? formatClock(displaySeconds) : formatMinSec(displaySeconds)
	);
</script>

<Dialog.Root bind:open={routineTimer.open}>
	<Dialog.Content class="sm:max-w-md">
		{#if routine}
			<Dialog.Header>
				<div class="flex flex-wrap items-center gap-2">
					<Badge variant="secondary">{routine.sessionGroup}</Badge>
					<span class="text-xs text-muted-foreground tabular-nums">
						~{routine.estimatedMinutes}m
					</span>
					{#if active?.status === 'running'}
						<Badge
							variant="outline"
							class="gap-1.5 border-emerald-500/40 bg-emerald-500/10 text-xs text-emerald-700 dark:text-emerald-300"
						>
							<span class="size-1.5 animate-pulse rounded-full bg-emerald-500"></span>
							Tracking
						</Badge>
					{:else if active?.status === 'paused'}
						<Badge variant="outline" class="text-xs text-muted-foreground">Paused</Badge>
					{:else if active?.status === 'completed'}
						<Badge
							variant="outline"
							class="border-amber-500/40 bg-amber-500/10 text-xs text-amber-700 dark:text-amber-300"
						>
							Countdown done
						</Badge>
					{/if}
				</div>
				<Dialog.Title class="pt-1">{routine.name}</Dialog.Title>
				{#if routine.description}
					<Dialog.Description>{routine.description}</Dialog.Description>
				{:else if routine.activityName}
					<Dialog.Description class="inline-flex items-center gap-1.5 text-xs">
						<Link2 class="size-3" />
						Logs session to {routine.activityName} on completion
					</Dialog.Description>
				{/if}
			</Dialog.Header>

			<div class="space-y-4 py-2">
				<Tabs.Root
					value={mode}
					onValueChange={(v) => {
						routineTimer.setMode(v === 'countdown' ? 'countdown' : 'stopwatch');
					}}
				>
					<Tabs.List class="grid w-full grid-cols-2">
						<Tabs.Trigger value="stopwatch">Stopwatch</Tabs.Trigger>
						<Tabs.Trigger value="countdown">Countdown ({targetMinutesLabel}m)</Tabs.Trigger>
					</Tabs.List>
				</Tabs.Root>

				<div class="flex flex-col items-center gap-4">
					<div class="relative flex size-36 items-center justify-center">
						<svg class="size-full -rotate-90" viewBox="0 0 120 120">
							<circle
								cx="60"
								cy="60"
								r={RADIUS}
								fill="none"
								stroke="currentColor"
								stroke-width="6"
								class="text-muted"
							/>
							<circle
								cx="60"
								cy="60"
								r={RADIUS}
								fill="none"
								stroke="currentColor"
								stroke-width="6"
								stroke-linecap="round"
								stroke-dasharray={CIRCUMFERENCE}
								stroke-dashoffset={dashOffset}
								class="{mode === 'countdown'
									? 'text-amber-500'
									: 'text-emerald-500'} transition-[stroke-dashoffset] duration-300"
							/>
						</svg>
						<div class="absolute flex flex-col items-center">
							<span class="text-2xl font-semibold tracking-tight tabular-nums">
								{formattedClock}
							</span>
							{#if active?.status === 'completed'}
								<span class="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
									Time's up
								</span>
							{:else if mode === 'countdown' && elapsedSeconds > 0}
								<span class="text-[11px] text-muted-foreground tabular-nums">
									{formatMinSec(elapsedSeconds)} elapsed
								</span>
							{/if}
						</div>
					</div>

					<div class="flex flex-wrap items-center justify-center gap-2">
						{#if !active}
							<Button size="sm" onclick={() => routineTimer.startSelected()}>
								<Play class="size-3.5 fill-current" />
								{m.activities_start()}
							</Button>
						{:else if active.status === 'running'}
							<Button
								size="sm"
								variant="outline"
								onclick={() => routineTimer.pause(active.routineId)}
							>
								<Pause class="size-3.5" />
								{m.pomodoro_pause()}
							</Button>
						{:else}
							<Button size="sm" onclick={() => routineTimer.resume(active.routineId)}>
								<Play class="size-3.5 fill-current" />
								{elapsedSeconds > 0 ? m.pomodoro_resume() : m.activities_start()}
							</Button>
						{/if}

						{#if active && mode === 'countdown'}
							<Button
								size="sm"
								variant="outline"
								onclick={() => routineTimer.extendCountdown(active.routineId, 5)}
							>
								<Plus class="size-3.5" />
								+5m
							</Button>
						{/if}

						{#if active}
							<Button
								size="icon-sm"
								variant="outline"
								onclick={() => routineTimer.reset(active.routineId)}
								aria-label={m.pomodoro_reset()}
								title={m.pomodoro_reset()}
							>
								<RotateCcw class="size-3.5" />
							</Button>
						{/if}
					</div>
				</div>

				{#if routine.checklistItems.length > 0}
					<div class="space-y-2 rounded-xl border p-3">
						<p class="text-xs font-medium text-muted-foreground">{m.routines_checklist()}</p>
						<div class="space-y-2">
							{#each routine.checklistItems as item (item.id)}
								<label class="flex items-center gap-2.5 text-sm">
									<Checkbox
										checked={Boolean(checkedMap[item.id])}
										onCheckedChange={(val) => {
											routineTimer.toggleStep(item.id, Boolean(val));
										}}
									/>
									<span class={checkedMap[item.id] ? 'text-muted-foreground line-through' : ''}>
										{item.label}
									</span>
								</label>
							{/each}
						</div>
					</div>
				{/if}
			</div>

			<Dialog.Footer class="flex-wrap gap-2 sm:justify-between">
				<div class="flex items-center gap-1.5">
					{#if active}
						<Button
							type="button"
							variant="ghost"
							size="sm"
							class="text-muted-foreground hover:text-destructive"
							onclick={() => routineTimer.discard(active.routineId)}
						>
							Discard
						</Button>
					{:else}
						<Button type="button" variant="ghost" size="sm" onclick={() => routineTimer.minimize()}>
							{m.common_cancel()}
						</Button>
					{/if}
				</div>

				<div class="flex items-center gap-2">
					{#if active}
						<Button
							type="button"
							variant="outline"
							size="sm"
							onclick={() => routineTimer.minimize()}
						>
							Minimize
						</Button>
					{/if}
					<Button
						type="button"
						size="sm"
						disabled={submitting}
						class="bg-emerald-600 text-white hover:bg-emerald-700"
						onclick={() => routineTimer.complete(routine.id)}
					>
						<Check class="size-4" />
						{m.routines_quick_complete()}
					</Button>
				</div>
			</Dialog.Footer>
		{/if}
	</Dialog.Content>
</Dialog.Root>
