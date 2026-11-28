<script lang="ts">
	import Play from '@lucide/svelte/icons/play';
	import Square from '@lucide/svelte/icons/square';
	import Plus from '@lucide/svelte/icons/plus';
	import { toast } from 'svelte-sonner';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { liveClock } from '#lib/stores/clock.svelte.js';
	import { pomodoro } from '#lib/stores/pomodoro.svelte.js';
	import { timerFlow } from '#lib/stores/timer-flow.svelte.js';
	import { formatMinSec } from '#lib/utils/duration.js';
	import * as m from '#lib/paraglide/messages.js';

	const PRESETS = [15, 25, 45, 50];
	const RADIUS = 54;
	const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
	const notifiedKeys: Record<string, true> = {};

	let dashOffset = $derived(CIRCUMFERENCE * (1 - pomodoro.progressPercent / 100));
	let alreadyTracking = $derived(
		pomodoro.activityId
			? timerFlow.activeSessions.some((s) => s.activityId === pomodoro.activityId)
			: false
	);

	// Notify once when a live Pomodoro block reaches zero while the user is active
	$effect(() => {
		const sessions = pomodoro.activeSessions;
		const liveKeys = new Set(sessions.map((s) => `${s.id}:${s.pomodoroEndAt}`));
		for (const key of Object.keys(notifiedKeys)) {
			if (!liveKeys.has(key)) delete notifiedKeys[key];
		}
		if (sessions.length === 0) return;
		const now = liveClock.nowMs;
		for (const s of sessions) {
			if (!s.pomodoroEndAt) continue;
			const endMs = new Date(s.pomodoroEndAt).getTime();
			const key = `${s.id}:${s.pomodoroEndAt}`;
			if (endMs <= now && !notifiedKeys[key]) {
				notifiedKeys[key] = true;
				if (now - endMs < 5000 && s.activityId) {
					toast.success(`Pomodoro block finished: ${s.activityName}`);
					pomodoro.openForActivity(s.activityId, s.activityName);
				}
			}
		}
	});
</script>

<Dialog.Root bind:open={pomodoro.open}>
	<Dialog.Content class="sm:max-w-sm">
		<Dialog.Header>
			<div class="flex items-center gap-2">
				<Dialog.Title>{m.pomodoro_title()}</Dialog.Title>
				{#if pomodoro.status === 'running'}
					<Badge variant="secondary" class="text-xs text-amber-600 dark:text-amber-400">
						Active
					</Badge>
				{/if}
			</div>
			<Dialog.Description class="truncate font-medium text-foreground">
				{pomodoro.activityName}
			</Dialog.Description>
		</Dialog.Header>

		<div class="flex flex-col items-center gap-5 py-4">
			{#if pomodoro.status === 'idle'}
				<div class="flex items-center gap-1.5">
					{#each PRESETS as mins (mins)}
						<Button
							size="sm"
							variant={pomodoro.durationMinutes === mins ? 'default' : 'outline'}
							onclick={() => pomodoro.setDuration(mins)}
						>
							{mins}m
						</Button>
					{/each}
				</div>
			{/if}

			<div class="relative flex size-36 items-center justify-center">
				<svg class="size-full -rotate-90" viewBox="0 0 128 128">
					<circle
						cx="64"
						cy="64"
						r={RADIUS}
						fill="none"
						stroke="currentColor"
						stroke-width="6"
						class="text-muted"
					/>
					<circle
						cx="64"
						cy="64"
						r={RADIUS}
						fill="none"
						stroke="currentColor"
						stroke-width="6"
						stroke-linecap="round"
						stroke-dasharray={CIRCUMFERENCE}
						stroke-dashoffset={dashOffset}
						class="text-amber-500 transition-[stroke-dashoffset] duration-500"
					/>
				</svg>
				<div class="absolute flex flex-col items-center">
					<span class="text-3xl font-semibold tracking-tight tabular-nums">
						{formatMinSec(pomodoro.remainingSeconds)}
					</span>
					{#if pomodoro.status === 'completed'}
						<span class="text-xs font-medium text-emerald-600 dark:text-emerald-400">
							Block complete
						</span>
					{/if}
				</div>
			</div>

			{#if pomodoro.status === 'idle'}
				<Button
					class="w-full"
					disabled={timerFlow.busy || pomodoro.busy}
					onclick={() => pomodoro.start()}
				>
					<Play class="size-4" />
					{alreadyTracking
						? 'Attach Pomodoro countdown'
						: `Start ${pomodoro.durationMinutes}m session`}
				</Button>
			{:else}
				<div class="flex w-full items-center gap-2">
					<Button
						variant="outline"
						class="flex-1"
						disabled={pomodoro.busy}
						onclick={() => pomodoro.extendMinutes(5)}
					>
						<Plus class="size-4" />
						+5m
					</Button>
					<Button
						variant="destructive"
						class="flex-1"
						disabled={timerFlow.busy || pomodoro.busy}
						onclick={() => pomodoro.stopAndWrapUp()}
					>
						<Square class="size-3.5 fill-current" />
						Stop &amp; Save
					</Button>
				</div>
			{/if}
		</div>

		<Dialog.Footer class="flex-wrap gap-2 sm:justify-between">
			{#if pomodoro.status === 'idle'}
				<Button variant="ghost" size="sm" onclick={() => pomodoro.clearCountdown()}>
					{m.common_cancel()}
				</Button>
			{:else}
				<Button
					variant="ghost"
					size="sm"
					class="text-muted-foreground"
					onclick={() => pomodoro.clearCountdown()}
				>
					Clear countdown
				</Button>
				<Button variant="outline" size="sm" onclick={() => (pomodoro.open = false)}>
					Minimize
				</Button>
			{/if}
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>
