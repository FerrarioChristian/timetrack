<script lang="ts">
	import { SvelteSet } from 'svelte/reactivity';
	import Check from '@lucide/svelte/icons/check';
	import Square from '@lucide/svelte/icons/square';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import * as Kbd from '#lib/components/ui/kbd/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import { Checkbox } from '#lib/components/ui/checkbox/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import DatePicker from '#lib/components/shared/DatePicker.svelte';
	import { isMacPlatform } from '#lib/shortcuts/format.js';
	import { focusInputAfterOpen, submitFormOnModEnter } from '#lib/shortcuts/dialog.js';
	import { formatClock } from '#lib/utils/duration.js';
	import { liveClock } from '#lib/stores/clock.svelte.js';
	import { timerFlow } from '#lib/stores/timer-flow.svelte.js';
	import * as m from '#lib/paraglide/messages.js';
	import { ParaglideMessage } from '@inlang/paraglide-js-svelte';

	let notes = $state('');
	const completedTodoIds = new SvelteSet<string>();
	let markPlanItemDone = $state(false);
	let nextTodoTitle = $state('');
	let nextTodoPlannedDate = $state('');
	let nextTodoEstimatedMinutes = $state('');
	let formEl = $state<HTMLFormElement | undefined>(undefined);
	let notesEl = $state<HTMLTextAreaElement | null>(null);
	let modSymbol = $derived(typeof document !== 'undefined' && isMacPlatform() ? '⌘↵' : 'Ctrl↵');

	$effect(() => {
		if (!timerFlow.wrapUpDialogOpen) return;
		notes = '';
		completedTodoIds.clear();
		markPlanItemDone = false;
		nextTodoTitle = '';
		nextTodoPlannedDate = '';
		nextTodoEstimatedMinutes = '';
	});

	let openTodos = $derived(timerFlow.stoppingSession?.openTodos ?? []);

	function toggleTodoCompletion(todoId: string, checked: boolean) {
		if (checked) {
			completedTodoIds.add(todoId);
		} else {
			completedTodoIds.delete(todoId);
		}
	}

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
		const selectedIds = [...completedTodoIds];
		const focusedTodoId = timerFlow.stoppingSession?.todoId ?? null;
		timerFlow.confirmStop({
			notes: notes.trim() || null,
			markTodoDone: Boolean(focusedTodoId && completedTodoIds.has(focusedTodoId)),
			completedTodoIds: selectedIds,
			markPlanItemDone,
			nextTodoTitle: nextTodoTitle.trim() || null,
			nextTodoPlannedDate: nextTodoPlannedDate.trim() || null,
			nextTodoEstimatedMinutes: est && Number.isFinite(est) && est > 0 ? est : null
		});
	}
</script>

<Dialog.Root bind:open={timerFlow.wrapUpDialogOpen}>
	<Dialog.Content
		onOpenAutoFocus={(e) => {
			e.preventDefault();
			focusInputAfterOpen(() => notesEl);
		}}
		onkeydown={(e) => submitFormOnModEnter(e, formEl)}
		class="sm:max-w-lg"
	>
		{#if timerFlow.stoppingSession}
			<Dialog.Header class="min-w-0">
				<div class="flex min-w-0 items-center justify-between gap-2 pr-6">
					<Dialog.Title>{m.session_wrap_title()}</Dialog.Title>
					<Badge variant="secondary" class="shrink-0 font-mono tabular-nums">
						{formatClock(elapsedSeconds)}
					</Badge>
				</div>
				<Dialog.Description class="min-w-0 break-words">
					{timerFlow.stoppingSession.activityName}
					{#if timerFlow.stoppingSession.todoTitle}
						· {timerFlow.stoppingSession.todoTitle}
					{/if}
				</Dialog.Description>
			</Dialog.Header>

			<form bind:this={formEl} onsubmit={handleSave} class="min-w-0 space-y-4 pt-1">
				<div class="space-y-1.5">
					<Label for="wrap-notes">{m.session_wrap_notes_label()}</Label>
					<Textarea
						bind:ref={notesEl}
						id="wrap-notes"
						rows={2}
						maxlength={1000}
						bind:value={notes}
						placeholder={m.session_wrap_notes_placeholder()}
					/>
				</div>

				{#if openTodos.length > 0}
					<div class="min-w-0 space-y-2 rounded-xl border bg-muted/20 p-3">
						<div class="flex items-center justify-between gap-2">
							<Label class="text-xs font-medium text-muted-foreground">
								{m.session_wrap_mark_todos_label()}
							</Label>
							{#if completedTodoIds.size > 0}
								<Badge variant="secondary" class="shrink-0 tabular-nums">
									{m.session_wrap_selected_count({ count: String(completedTodoIds.size) })}
								</Badge>
							{/if}
						</div>
						<div class="max-h-40 min-w-0 space-y-1.5 overflow-y-auto pr-1">
							{#each openTodos as t (t.id)}
								{@const isChecked = completedTodoIds.has(t.id)}
								<label
									class="flex min-w-0 cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 text-sm transition-colors hover:bg-muted/40"
								>
									<Checkbox
										checked={isChecked}
										onCheckedChange={(v) => toggleTodoCompletion(t.id, Boolean(v))}
									/>
									<span
										class="min-w-0 flex-1 truncate {isChecked ? 'line-through opacity-70' : ''}"
									>
										{t.title}
									</span>
									{#if t.id === timerFlow.stoppingSession.todoId}
										<Badge variant="outline" class="shrink-0 text-xs font-normal">
											{m.session_wrap_current()}
										</Badge>
									{/if}
								</label>
							{/each}
						</div>
					</div>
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
							<ParaglideMessage
								message={m.session_wrap_mark_todo}
								inputs={{ title: timerFlow.stoppingSession.activityName }}
							>
								{#snippet i({ children })}
									<i>{@render children?.()}</i>
								{/snippet}
							</ParaglideMessage>
						</span>
					</label>
				{/if}

				<div class="space-y-2 rounded-xl border p-3">
					<Label for="wrap-next-todo" class="text-muted-foreground">
						{m.session_wrap_next_todo_label()}
					</Label>
					<Input
						id="wrap-next-todo"
						bind:value={nextTodoTitle}
						maxlength={180}
						placeholder={m.session_wrap_next_todo_placeholder()}
					/>
					{#if nextTodoTitle.trim().length > 0}
						<div class="grid grid-cols-2 gap-2 pt-1">
							<div class="space-y-1">
								<Label for="wrap-next-date" class="text-xs text-muted-foreground">
									{m.session_wrap_planned_date()}
								</Label>
								<DatePicker
									id="wrap-next-date"
									bind:value={nextTodoPlannedDate}
									placeholder={m.common_pick_date()}
									class="w-full"
								/>
							</div>
							<div class="space-y-1">
								<Label for="wrap-next-est" class="text-xs text-muted-foreground">
									{m.session_wrap_estimate_min()}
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
						{m.session_wrap_skip_stop()}
					</Button>
					<Button type="submit" disabled={timerFlow.busy}>
						<Check class="size-4" />
						{m.session_wrap_save_stop()}
						<Kbd.Root
							class="ml-0.5 hidden bg-primary-foreground/15 text-primary-foreground sm:inline-flex"
						>
							{modSymbol}
						</Kbd.Root>
					</Button>
				</Dialog.Footer>
			</form>
		{/if}
	</Dialog.Content>
</Dialog.Root>
