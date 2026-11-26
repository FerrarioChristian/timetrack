<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import Clock from '@lucide/svelte/icons/clock';
	import { toast } from 'svelte-sonner';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import { formatDuration } from '#lib/utils/duration.js';
	import * as m from '#lib/paraglide/messages.js';

	interface Props {
		open: boolean;
		currentWakeTime: string;
		currentBedTime: string;
		currentSleepTargetMinutes: number;
		onClose: () => void;
	}

	let {
		open = $bindable(),
		currentWakeTime,
		currentBedTime,
		currentSleepTargetMinutes,
		onClose
	}: Props = $props();

	let wakeTime = $state('08:00');
	let bedTime = $state('23:30');
	let targetHours = $state(8);
	let targetMinutes = $state(0);
	let saving = $state(false);

	$effect(() => {
		if (open) {
			wakeTime = currentWakeTime;
			bedTime = currentBedTime;
			targetHours = Math.floor(currentSleepTargetMinutes / 60);
			targetMinutes = currentSleepTargetMinutes % 60;
		}
	});

	let totalTargetMins = $derived(Math.max(180, Math.min(960, targetHours * 60 + targetMinutes)));
	let defaultWakingMins = $derived(Math.max(60, 1440 - totalTargetMins));

	async function handleSubmit(e: SubmitEvent) {
		e.preventDefault();
		if (saving) return;
		saving = true;
		try {
			const res = await fetch('/api/user/schedule', {
				method: 'PATCH',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({
					wakeTime,
					bedTime,
					sleepTargetMinutes: totalTargetMins
				})
			});
			if (res.ok) {
				toast.success('Daily schedule updated');
				onClose();
				await invalidateAll();
			} else {
				const err = await res.json().catch(() => ({}));
				toast.error(String(err.error ?? 'Could not save schedule'));
			}
		} finally {
			saving = false;
		}
	}
</script>

<Dialog.Root bind:open>
	<Dialog.Content class="sm:max-w-md">
		<Dialog.Header>
			<Dialog.Title class="flex items-center gap-2">
				<Clock class="size-4 text-muted-foreground" />
				{m.schedule_settings()}
			</Dialog.Title>
			<Dialog.Description>
				Configure your typical waking window and target sleep to calibrate your daily time budget.
			</Dialog.Description>
		</Dialog.Header>

		<form onsubmit={handleSubmit} class="space-y-4 pt-1">
			<div class="grid grid-cols-2 gap-3">
				<div class="space-y-1.5">
					<Label for="sched-wake">Typical wake time</Label>
					<Input id="sched-wake" type="time" required bind:value={wakeTime} />
				</div>
				<div class="space-y-1.5">
					<Label for="sched-bed">Typical bedtime</Label>
					<Input id="sched-bed" type="time" required bind:value={bedTime} />
				</div>
			</div>

			<div class="grid grid-cols-2 gap-3">
				<div class="space-y-1.5">
					<Label for="sched-sh">{m.sleep_target()} (hours)</Label>
					<Input id="sched-sh" type="number" min={3} max={14} required bind:value={targetHours} />
				</div>
				<div class="space-y-1.5">
					<Label for="sched-sm">{m.sleep_target()} (min)</Label>
					<Input
						id="sched-sm"
						type="number"
						min={0}
						max={55}
						step={5}
						required
						bind:value={targetMinutes}
					/>
				</div>
			</div>

			<div class="flex items-center justify-between rounded-xl border bg-muted/25 px-3.5 py-2.5">
				<span class="text-sm text-muted-foreground">Waking day budget</span>
				<span class="font-mono text-sm font-semibold tabular-nums">
					{formatDuration(defaultWakingMins * 60)} awake · {formatDuration(totalTargetMins * 60)} sleep
				</span>
			</div>

			<Dialog.Footer>
				<Button type="button" variant="ghost" onclick={onClose}>{m.common_cancel()}</Button>
				<Button type="submit" disabled={saving}>{m.common_save()}</Button>
			</Dialog.Footer>
		</form>
	</Dialog.Content>
</Dialog.Root>
