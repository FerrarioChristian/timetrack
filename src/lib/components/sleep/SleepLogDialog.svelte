<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import Moon from '@lucide/svelte/icons/moon';
	import { toast } from 'svelte-sonner';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import TimePicker from '#lib/components/shared/TimePicker.svelte';
	import { submitFormOnModEnter } from '#lib/shortcuts/dialog.js';
	import { formatDuration } from '#lib/utils/duration.js';
	import type { SleepLogView } from '#lib/server/services/sleep.service.js';
	import * as m from '#lib/paraglide/messages.js';

	interface Props {
		open: boolean;
		dateStr: string;
		defaultBedTime: string;
		defaultWakeTime: string;
		existing?: SleepLogView | null;
		onClose: () => void;
	}

	let {
		open = $bindable(),
		dateStr,
		defaultBedTime,
		defaultWakeTime,
		existing = null,
		onClose
	}: Props = $props();

	let bedTime = $state('23:00');
	let wakeTime = $state('08:00');
	let quality = $state<number | null>(4);
	let notes = $state('');
	let saving = $state(false);
	let formEl = $state<HTMLFormElement | undefined>(undefined);

	function calcSpanMinutes(start: string, end: string): number {
		const sm = /^(\d{2}):(\d{2})$/.exec(start);
		const em = /^(\d{2}):(\d{2})$/.exec(end);
		if (!sm || !em) return 480;
		const s = Number(sm[1]) * 60 + Number(sm[2]);
		const e = Number(em[1]) * 60 + Number(em[2]);
		const diff = (e - s + 1440) % 1440;
		return diff === 0 ? 480 : diff;
	}

	let computedMinutes = $derived(calcSpanMinutes(bedTime, wakeTime));

	$effect(() => {
		if (open) {
			bedTime = existing?.bedTimeLabel ?? defaultBedTime;
			wakeTime = existing?.wakeTimeLabel ?? defaultWakeTime;
			quality = existing?.quality ?? 4;
			notes = existing?.notes ?? '';
		}
	});

	async function handleSubmit(e: SubmitEvent) {
		e.preventDefault();
		if (saving) return;
		saving = true;
		try {
			const res = await fetch('/api/sleep', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({
					date: dateStr,
					bedTime,
					wakeTime,
					durationMinutes: computedMinutes,
					quality,
					notes: notes.trim() || null
				})
			});
			if (res.ok) {
				toast.success(m.sleep_logged_toast({ duration: formatDuration(computedMinutes * 60) }));
				onClose();
				await invalidateAll();
			} else {
				const err = await res.json().catch(() => ({}));
				toast.error(String(err.error ?? m.sleep_save_error()));
			}
		} finally {
			saving = false;
		}
	}
</script>

<Dialog.Root bind:open>
	<Dialog.Content onkeydown={(e) => submitFormOnModEnter(e, formEl)} class="sm:max-w-lg">
		<Dialog.Header>
			<Dialog.Title class="flex items-center gap-2">
				<Moon class="size-4 text-indigo-500" />
				{existing ? m.sleep_edit() : m.sleep_log()}
			</Dialog.Title>
			<Dialog.Description>
				{m.sleep_dialog_desc({ date: dateStr })}
			</Dialog.Description>
		</Dialog.Header>

		<form bind:this={formEl} onsubmit={handleSubmit} class="space-y-4 pt-1">
			<div class="grid grid-cols-2 gap-3">
				<div class="space-y-1.5">
					<Label for="sleep-bed">{m.sleep_bedtime()}</Label>
					<TimePicker id="sleep-bed" bind:value={bedTime} clearable={false} class="w-full" />
				</div>
				<div class="space-y-1.5">
					<Label for="sleep-wake">{m.sleep_wake_time()}</Label>
					<TimePicker id="sleep-wake" bind:value={wakeTime} clearable={false} class="w-full" />
				</div>
			</div>

			<div class="flex items-center justify-between rounded-xl border bg-muted/25 px-3.5 py-2.5">
				<span class="text-sm text-muted-foreground">{m.sleep_total()}</span>
				<span class="font-mono text-base font-semibold tabular-nums">
					{formatDuration(computedMinutes * 60)}
				</span>
			</div>

			<div class="space-y-1.5">
				<Label>{m.sleep_quality({ optional: m.common_optional() })}</Label>
				<div class="flex items-center gap-1.5">
					{#each [1, 2, 3, 4, 5] as q (q)}
						<Button
							type="button"
							size="sm"
							variant={quality === q ? 'default' : 'outline'}
							onclick={() => (quality = quality === q ? null : q)}
						>
							{q}/5
						</Button>
					{/each}
				</div>
			</div>

			<div class="space-y-1.5">
				<Label for="sleep-notes">{m.common_notes()} ({m.common_optional()})</Label>
				<Textarea
					id="sleep-notes"
					rows={2}
					maxlength={400}
					bind:value={notes}
					placeholder={m.sleep_notes_placeholder()}
				/>
			</div>

			<Dialog.Footer>
				<Button type="button" variant="ghost" onclick={onClose}>{m.common_cancel()}</Button>
				<Button type="submit" disabled={saving}>{m.common_save()}</Button>
			</Dialog.Footer>
		</form>
	</Dialog.Content>
</Dialog.Root>
