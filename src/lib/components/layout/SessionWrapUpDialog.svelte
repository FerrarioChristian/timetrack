<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	import Square from '@lucide/svelte/icons/square';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import { Checkbox } from '#lib/components/ui/checkbox/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import DatePicker from '#lib/components/shared/DatePicker.svelte';
	import { formatClock } from '#lib/utils/duration.js';
	import { liveClock } from '#lib/stores/clock.svelte.js';
	import { timerFlow } from '#lib/stores/timer-flow.svelte.js';

	let notes = $state('');
	let markTodoDone = $state(false);
	let markPlanItemDone = $state(false);
	let nextTodoTitle = $state('');
	let nextTodoPlannedDate = $state('');
	let nextTodoEstimatedMinutes = $state('');

	$effect(() => {
		if (!timerFlow.wrapUpDialogOpen) return;
		notes = '';
		markTodoDone = false;
		markPlanItemDone = false;
		nextTodoTitle = '';
		nextTodoPlannedDate = '';
		nextTodoEstimatedMinutes = '';
	});

	let elapsedSeconds = $derived(
		timerFlow.wrapUpDialogOpen && timerFlow.stoppingSession
			? Math.max(
					0,
					Math.floor(
						(liveClock.nowMs - new Date(timerFlow.stoppingSession.startAt).getTime()) / 1000
					)
				)
			: 0
	);

	function handleSave(e: SubmitEvent) {
		e.preventDefault();
		const est = nextTodoEstimatedMinutes.trim() ? Number(nextTodoEstimatedMinutes) : null;
		timerFlow.confirmStop({
			notes: notes.trim() || null,
			markTodoDone,
			markPlanItemDone,
			nextTodoTitle: nextTodoTitle.trim() || null,
			nextTodoPlannedDate: nextTodoPlannedDate.trim() || null,
			nextTodoEstimatedMinutes: est && Number.isFinite(est) && est > 0 ? est : null
		});
	}
</script>

<Dialog.Root bind:open={timerFlow.wrapUpDialogOpen}>
	<Dialog.Content class="sm:max-w-lg">
		{#if timerFlow.stoppingSession}
			<Dialog.Header>
				<div class="flex items-center justify-between gap-2 pr-6">
					<Dialog.Title>Session wrap-up</Dialog.Title>
					<Badge variant="secondary" class="font-mono tabular-nums">
						{formatClock(elapsedSeconds)}
					</Badge>
				</div>
				<Dialog.Description>
					{timerFlow.stoppingSession.activityName}
					{#if timerFlow.stoppingSession.todoTitle}
						· {timerFlow.stoppingSession.todoTitle}
					{/if}
				</Dialog.Description>
			</Dialog.Header>

			<form onsubmit={handleSave} class="space-y-4 pt-1">
				<div class="space-y-1.5">
					<Label for="wrap-notes">What did you work on? (Optional)</Label>
					<Textarea
						id="wrap-notes"
						rows={2}
						maxlength={1000}
						bind:value={notes}
						placeholder="Short summary of progress or decisions..."
					/>
				</div>

				{#if timerFlow.stoppingSession.todoId && timerFlow.stoppingSession.todoTitle}
					<label
						class="flex cursor-pointer items-center gap-2.5 rounded-xl border bg-muted/25 px-3 py-2.5 text-sm"
					>
						<Checkbox checked={markTodoDone} onCheckedChange={(v) => (markTodoDone = Boolean(v))} />
						<span class="flex-1">
							Mark <strong>{timerFlow.stoppingSession.todoTitle}</strong> as done
						</span>
					</label>
				{/if}

				{#if timerFlow.stoppingSession.planItemId}
					<label
						class="flex cursor-pointer items-center gap-2.5 rounded-xl border bg-muted/25 px-3 py-2.5 text-sm"
					>
						<Checkbox
							checked={markPlanItemDone}
							onCheckedChange={(v) => (markPlanItemDone = Boolean(v))}
						/>
						<span class="flex-1">
							Mark <strong>{timerFlow.stoppingSession.activityName}</strong> as done
						</span>
					</label>
				{/if}

				<div class="space-y-2 rounded-xl border p-3">
					<Label for="wrap-next-todo" class="text-muted-foreground">
						Add follow-up todo for next session (Optional)
					</Label>
					<Input
						id="wrap-next-todo"
						bind:value={nextTodoTitle}
						maxlength={180}
						placeholder="e.g. Write tests for focus conflict dialog"
					/>
					{#if nextTodoTitle.trim().length > 0}
						<div class="grid grid-cols-2 gap-2 pt-1">
							<div class="space-y-1">
								<Label for="wrap-next-date" class="text-xs text-muted-foreground">
									Planned date
								</Label>
								<DatePicker
									id="wrap-next-date"
									bind:value={nextTodoPlannedDate}
									placeholder="Pick a date"
									class="w-full"
								/>
							</div>
							<div class="space-y-1">
								<Label for="wrap-next-est" class="text-xs text-muted-foreground">
									Estimate (min)
								</Label>
								<Input
									id="wrap-next-est"
									type="number"
									min={1}
									max={720}
									placeholder="30"
									bind:value={nextTodoEstimatedMinutes}
								/>
							</div>
						</div>
					{/if}
				</div>

				<Dialog.Footer class="flex-wrap justify-between gap-2 sm:justify-between">
					<Button
						type="button"
						variant="ghost"
						disabled={timerFlow.busy}
						onclick={() => timerFlow.confirmStop()}
					>
						<Square class="size-3.5 fill-current" />
						Skip & Stop
					</Button>
					<Button type="submit" disabled={timerFlow.busy}>
						<Check class="size-4" />
						Save & Stop
					</Button>
				</Dialog.Footer>
			</form>
		{/if}
	</Dialog.Content>
</Dialog.Root>
