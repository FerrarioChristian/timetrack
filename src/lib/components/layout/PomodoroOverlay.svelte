<script lang="ts">
	import Play from '@lucide/svelte/icons/play';
	import Pause from '@lucide/svelte/icons/pause';
	import RotateCcw from '@lucide/svelte/icons/rotate-ccw';
	import Check from '@lucide/svelte/icons/check';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { pomodoro } from '#lib/stores/pomodoro.svelte.js';
	import { formatMinSec } from '#lib/utils/duration.js';
	import * as m from '#lib/paraglide/messages.js';

	const PRESETS = [15, 25, 45, 50];
	const RADIUS = 54;
	const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

	let dashOffset = $derived(CIRCUMFERENCE * (1 - pomodoro.progressPercent / 100));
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
					<span class="font-mono text-3xl font-semibold tracking-tight tabular-nums">
						{formatMinSec(pomodoro.remainingSeconds)}
					</span>
					{#if pomodoro.status === 'completed'}
						<span class="text-xs font-medium text-emerald-600 dark:text-emerald-400">
							Complete
						</span>
					{:else if pomodoro.status === 'paused'}
						<span class="text-sm text-muted-foreground">Paused</span>
					{/if}
				</div>
			</div>

			<div class="flex w-full items-center justify-center gap-2">
				{#if pomodoro.status === 'idle'}
					<Button class="flex-1" onclick={() => pomodoro.start()}>
						<Play class="size-4" />
						{m.activities_start()}
					</Button>
				{:else if pomodoro.status === 'running'}
					<Button variant="outline" class="flex-1" onclick={() => pomodoro.pause()}>
						<Pause class="size-4" />
						{m.pomodoro_pause()}
					</Button>
				{:else if pomodoro.status === 'paused'}
					<Button class="flex-1" onclick={() => pomodoro.resume()}>
						<Play class="size-4" />
						{m.pomodoro_resume()}
					</Button>
				{/if}

				{#if pomodoro.status !== 'idle'}
					<Button
						variant="outline"
						size="icon"
						onclick={() => pomodoro.reset()}
						aria-label={m.pomodoro_reset()}
					>
						<RotateCcw class="size-4" />
					</Button>
				{/if}
			</div>
		</div>

		<Dialog.Footer class="flex-wrap gap-2 sm:justify-between">
			{#if pomodoro.status === 'idle'}
				<Button variant="ghost" size="sm" onclick={() => pomodoro.discard()}>
					{m.common_cancel()}
				</Button>
			{:else}
				<Button
					variant="ghost"
					size="sm"
					class="text-muted-foreground hover:text-destructive"
					onclick={() => pomodoro.discard()}
				>
					Discard
				</Button>

				<div class="flex items-center gap-2">
					<Button variant="outline" size="sm" onclick={() => (pomodoro.open = false)}>
						Minimize
					</Button>
					{#if pomodoro.elapsedSeconds >= 1}
						<Button size="sm" disabled={pomodoro.saving} onclick={() => pomodoro.saveSession()}>
							<Check class="size-4" />
							{pomodoro.status === 'completed' ? m.pomodoro_complete_save() : 'Stop & Save'}
						</Button>
					{/if}
				</div>
			{/if}
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>
