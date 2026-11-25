<script lang="ts">
	import { enhance } from '$app/forms';
	import Play from '@lucide/svelte/icons/play';
	import Pause from '@lucide/svelte/icons/pause';
	import RotateCcw from '@lucide/svelte/icons/rotate-ccw';
	import Check from '@lucide/svelte/icons/check';
	import { toast } from 'svelte-sonner';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Checkbox } from '#lib/components/ui/checkbox/index.js';
	import { formatMinSec } from '#lib/utils/duration.js';
	import type { RoutineView } from '#lib/server/services/routine.service.js';
	import * as m from '#lib/paraglide/messages.js';

	interface Props {
		open: boolean;
		routine: RoutineView | null;
		onClose: () => void;
	}

	let { open = $bindable(), routine, onClose }: Props = $props();

	let mode = $state<'countdown' | 'stopwatch'>('stopwatch');
	let running = $state(false);
	let elapsedSeconds = $state(0);
	let checkedMap = $state<Record<string, boolean>>({});
	let submitting = $state(false);

	const RADIUS = 52;
	const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

	let estimatedSec = $derived((routine?.estimatedMinutes ?? 5) * 60);
	let displaySeconds = $derived(
		mode === 'countdown' ? Math.max(0, estimatedSec - elapsedSeconds) : elapsedSeconds
	);
	let progressRatio = $derived(
		mode === 'countdown'
			? Math.min(1, elapsedSeconds / Math.max(1, estimatedSec))
			: (elapsedSeconds % 60) / 60
	);
	let dashOffset = $derived(CIRCUMFERENCE * (1 - progressRatio));

	$effect(() => {
		if (open && routine) {
			mode = 'stopwatch';
			running = false;
			elapsedSeconds = 0;
			checkedMap = {};
		}
	});

	$effect(() => {
		if (!open || !running) return;
		const id = setInterval(() => {
			elapsedSeconds += 1;
			if (mode === 'countdown' && elapsedSeconds >= estimatedSec) {
				running = false;
				toast.info('Countdown finished!');
			}
		}, 1000);
		return () => clearInterval(id);
	});
</script>

<Dialog.Root bind:open>
	<Dialog.Content class="sm:max-w-md">
		{#if routine}
			<Dialog.Header>
				<div class="flex items-center gap-2">
					<Badge variant="secondary" class="text-[11px]">{routine.sessionGroup}</Badge>
					<span class="font-mono text-xs text-muted-foreground">~{routine.estimatedMinutes}m</span>
				</div>
				<Dialog.Title class="pt-1">{routine.name}</Dialog.Title>
				{#if routine.description}
					<Dialog.Description>{routine.description}</Dialog.Description>
				{/if}
			</Dialog.Header>

			<div class="space-y-4 py-2">
				<div class="grid grid-cols-2 gap-1.5 rounded-lg bg-muted p-1">
					<button
						type="button"
						onclick={() => {
							mode = 'stopwatch';
							running = false;
							elapsedSeconds = 0;
						}}
						class="rounded-md py-1.5 text-xs font-medium transition-colors {mode === 'stopwatch'
							? 'bg-background text-foreground shadow-xs'
							: 'text-muted-foreground'}"
					>
						Stopwatch
					</button>
					<button
						type="button"
						onclick={() => {
							mode = 'countdown';
							running = false;
							elapsedSeconds = 0;
						}}
						class="rounded-md py-1.5 text-xs font-medium transition-colors {mode === 'countdown'
							? 'bg-background text-foreground shadow-xs'
							: 'text-muted-foreground'}"
					>
						Countdown ({routine.estimatedMinutes}m)
					</button>
				</div>

				<div class="flex flex-col items-center gap-4">
					<div class="relative flex size-32 items-center justify-center">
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
								class="text-emerald-500 transition-[stroke-dashoffset] duration-300"
							/>
						</svg>
						<span class="absolute font-mono text-2xl font-semibold tabular-nums">
							{formatMinSec(displaySeconds)}
						</span>
					</div>

					<div class="flex items-center gap-2">
						<Button
							size="sm"
							variant={running ? 'outline' : 'default'}
							onclick={() => (running = !running)}
						>
							{#if running}
								<Pause class="size-3.5" />
								{m.pomodoro_pause()}
							{:else}
								<Play class="size-3.5" />
								{elapsedSeconds > 0 ? m.pomodoro_resume() : m.activities_start()}
							{/if}
						</Button>
						<Button
							size="icon-sm"
							variant="outline"
							onclick={() => {
								running = false;
								elapsedSeconds = 0;
							}}
							aria-label={m.pomodoro_reset()}
						>
							<RotateCcw class="size-3.5" />
						</Button>
					</div>
				</div>

				{#if routine.checklistItems.length > 0}
					<div class="space-y-2 rounded-lg border border-border/70 p-3">
						<p class="text-xs font-medium text-muted-foreground">{m.routines_checklist()}</p>
						<div class="space-y-2">
							{#each routine.checklistItems as item (item.id)}
								<label class="flex cursor-pointer items-center gap-2.5 text-sm">
									<Checkbox
										checked={Boolean(checkedMap[item.id])}
										onCheckedChange={(val) => {
											checkedMap = { ...checkedMap, [item.id]: Boolean(val) };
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

			<Dialog.Footer>
				<Button type="button" variant="ghost" onclick={onClose}>{m.common_cancel()}</Button>
				<form
					method="POST"
					action="?/complete"
					use:enhance={() => {
						submitting = true;
						running = false;
						return async ({ result, update }) => {
							submitting = false;
							if (result.type === 'success') {
								toast.success(`Completed: ${routine.name}`);
								onClose();
							}
							await update();
						};
					}}
				>
					<input type="hidden" name="id" value={routine.id} />
					<input
						type="hidden"
						name="actualDurationSeconds"
						value={elapsedSeconds > 0 ? elapsedSeconds : estimatedSec}
					/>
					<Button
						type="submit"
						disabled={submitting}
						class="bg-emerald-600 text-white hover:bg-emerald-700"
					>
						<Check class="size-4" />
						{m.routines_quick_complete()}
					</Button>
				</form>
			</Dialog.Footer>
		{/if}
	</Dialog.Content>
</Dialog.Root>
