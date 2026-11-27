<script lang="ts">
	import Play from '@lucide/svelte/icons/play';
	import Plus from '@lucide/svelte/icons/plus';
	import Clock from '@lucide/svelte/icons/clock';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { getFocusMeta } from '#lib/utils/focus.js';
	import { timerFlow } from '#lib/stores/timer-flow.svelte.js';
	import * as m from '#lib/paraglide/messages.js';

	let selectedTodoId = $state<string>('__general__');
	let newTodoTitle = $state('');

	$effect(() => {
		if (timerFlow.startDialogOpen && timerFlow.startRequest) {
			selectedTodoId = timerFlow.startRequest.openTodos?.[0]?.id ?? '__general__';
			newTodoTitle = '';
		}
	});

	let focusMeta = $derived(
		timerFlow.startRequest ? getFocusMeta(timerFlow.startRequest.focusLevel) : null
	);

	function handleSubmit(e: SubmitEvent) {
		e.preventDefault();
		if (newTodoTitle.trim().length > 0) {
			timerFlow.confirmStartSelection({ newTodoTitle: newTodoTitle.trim() });
		} else {
			timerFlow.confirmStartSelection({
				todoId: selectedTodoId === '__general__' ? null : selectedTodoId
			});
		}
	}
</script>

<Dialog.Root bind:open={timerFlow.startDialogOpen}>
	<Dialog.Content class="sm:max-w-lg">
		{#if timerFlow.startRequest && focusMeta}
			<Dialog.Header>
				<div class="flex items-center gap-2">
					<Dialog.Title>{timerFlow.startRequest.activityName}</Dialog.Title>
					<Badge variant="outline" class="gap-1.5 {focusMeta.badgeClass}">
						<span class="size-1.5 rounded-full {focusMeta.dotClass}"></span>
						{focusMeta.label}
					</Badge>
				</div>
				<Dialog.Description>
					Pick a project todo to track time against, or start a general session.
				</Dialog.Description>
			</Dialog.Header>

			<form onsubmit={handleSubmit} class="space-y-4 pt-1">
				<div class="max-h-56 space-y-1.5 overflow-y-auto">
					{#each timerFlow.startRequest.openTodos ?? [] as todo (todo.id)}
						<button
							type="button"
							onclick={() => {
								selectedTodoId = todo.id;
								newTodoTitle = '';
							}}
							class="flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-sm transition-colors {selectedTodoId ===
								todo.id && !newTodoTitle.trim()
								? 'border-foreground bg-muted/60 font-medium'
								: 'border-border hover:bg-muted/35'}"
						>
							<span class="truncate">{todo.title}</span>
							{#if todo.estimatedMinutes}
								<span
									class="inline-flex shrink-0 items-center gap-1 font-mono text-xs text-muted-foreground tabular-nums"
								>
									<Clock class="size-3" />
									~{todo.estimatedMinutes}m
								</span>
							{/if}
						</button>
					{/each}

					<button
						type="button"
						onclick={() => {
							selectedTodoId = '__general__';
							newTodoTitle = '';
						}}
						class="flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left text-sm transition-colors {selectedTodoId ===
							'__general__' && !newTodoTitle.trim()
							? 'border-foreground bg-muted/60 font-medium'
							: 'border-border text-muted-foreground hover:bg-muted/35'}"
					>
						<span>General session (no specific todo)</span>
					</button>
				</div>

				<div class="space-y-1.5">
					<Label for="quick-new-todo" class="flex items-center gap-1.5 text-muted-foreground">
						<Plus class="size-3.5" />
						Or create & start a new todo
					</Label>
					<Input
						id="quick-new-todo"
						bind:value={newTodoTitle}
						maxlength={180}
						placeholder="e.g. Fix calendar timezone edge case"
					/>
				</div>

				<Dialog.Footer>
					<Button type="button" variant="ghost" onclick={() => (timerFlow.startDialogOpen = false)}>
						{m.common_cancel()}
					</Button>
					<Button type="submit" disabled={timerFlow.busy}>
						<Play class="size-4" />
						{m.activities_start()}
					</Button>
				</Dialog.Footer>
			</form>
		{/if}
	</Dialog.Content>
</Dialog.Root>
