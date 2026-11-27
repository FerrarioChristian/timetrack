<script lang="ts">
	import { enhance } from '$app/forms';
	import Plus from '@lucide/svelte/icons/plus';
	import Play from '@lucide/svelte/icons/play';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import Clock from '@lucide/svelte/icons/clock';
	import Calendar from '@lucide/svelte/icons/calendar';
	import { toast } from 'svelte-sonner';
	import * as Select from '#lib/components/ui/select/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Checkbox } from '#lib/components/ui/checkbox/index.js';
	import DatePicker from '#lib/components/shared/DatePicker.svelte';
	import { TIME_SLOTS, TIME_SLOT_META, type FocusLevel, type TimeSlot } from '#lib/utils/focus.js';
	import { formatDuration } from '#lib/utils/duration.js';
	import { postJson, toastWithUndo } from '#lib/utils/toast.js';
	import { timerFlow } from '#lib/stores/timer-flow.svelte.js';
	import type { ActivityTodoView } from '#lib/server/services/todo.service.js';
	import * as m from '#lib/paraglide/messages.js';

	interface Props {
		activityId: string;
		activityName: string;
		activityFocusLevel: FocusLevel;
		activeTodoId: string | null;
		todos: ActivityTodoView[];
	}

	let { activityId, activityName, activityFocusLevel, activeTodoId, todos }: Props = $props();

	let showDone = $state(false);
	let newTitle = $state('');
	let newEstimate = $state('');
	let newPlannedDate = $state('');
	let newTimeSlot = $state<TimeSlot>('FLEXIBLE');
	let adding = $state(false);

	let openTodos = $derived(todos.filter((t) => t.status !== 'DONE'));
	let doneTodos = $derived(todos.filter((t) => t.status === 'DONE'));
	let displayedTodos = $derived(showDone ? doneTodos : openTodos);

	let toggleForm: HTMLFormElement | undefined = $state();
	let toggleTodoId = $state('');
	let toggleTodoTitle = $state('');
	let toggleWasDone = $state(false);
	let deleteForm: HTMLFormElement | undefined = $state();
	let deleteTodoId = $state('');

	function triggerToggle(todo: ActivityTodoView) {
		toggleTodoId = todo.id;
		toggleTodoTitle = todo.title;
		toggleWasDone = todo.status === 'DONE';
		queueMicrotask(() => toggleForm?.requestSubmit());
	}

	function triggerDelete(id: string) {
		deleteTodoId = id;
		queueMicrotask(() => deleteForm?.requestSubmit());
	}
</script>

<form
	bind:this={toggleForm}
	method="POST"
	action="?/toggleTodo"
	class="hidden"
	use:enhance={() => {
		const id = toggleTodoId;
		const title = toggleTodoTitle;
		const wasDone = toggleWasDone;
		return async ({ result, update }) => {
			if (result.type === 'success') {
				toastWithUndo(
					wasDone ? `Reopened "${title}"` : `Completed "${title}"`,
					() => postJson(`/api/todos/${id}/toggle`),
					{ undoSuccessMessage: wasDone ? `Marked "${title}" done again` : `Reopened "${title}"` }
				);
			}
			await update();
		};
	}}
>
	<input type="hidden" name="todoId" value={toggleTodoId} />
</form>

<form
	bind:this={deleteForm}
	method="POST"
	action="?/deleteTodo"
	class="hidden"
	use:enhance={() => {
		return async ({ result, update }) => {
			if (result.type === 'success') toast('Todo deleted');
			await update();
		};
	}}
>
	<input type="hidden" name="todoId" value={deleteTodoId} />
</form>

<section id="todos" class="space-y-4">
	<div class="flex flex-wrap items-center justify-between gap-2">
		<div class="flex items-center gap-2">
			<h2 class="text-base font-semibold tracking-tight">{m.todos_title()}</h2>
			<Badge variant="secondary" class="font-mono tabular-nums">{openTodos.length} open</Badge>
		</div>
		<div class="flex items-center gap-1.5">
			<Button
				size="xs"
				variant={!showDone ? 'default' : 'outline'}
				onclick={() => (showDone = false)}
			>
				Open ({openTodos.length})
			</Button>
			<Button
				size="xs"
				variant={showDone ? 'default' : 'outline'}
				onclick={() => (showDone = true)}
			>
				Done ({doneTodos.length})
			</Button>
		</div>
	</div>

	<form
		method="POST"
		action="?/createTodo"
		use:enhance={() => {
			adding = true;
			return async ({ result, update }) => {
				adding = false;
				if (result.type === 'success') {
					newTitle = '';
					newEstimate = '';
					newPlannedDate = '';
					newTimeSlot = 'FLEXIBLE';
					toast('Todo added');
				} else if (result.type === 'failure') {
					toast.error(String(result.data?.error ?? 'Could not add todo'));
				}
				await update();
			};
		}}
		class="flex flex-wrap items-center gap-2"
	>
		<input type="hidden" name="timeSlot" value={newTimeSlot} />
		<Input
			name="title"
			required
			maxlength={180}
			bind:value={newTitle}
			placeholder={m.todos_add_placeholder()}
			class="min-w-52 flex-1"
		/>
		<Input
			name="estimatedMinutes"
			type="number"
			min={1}
			max={720}
			bind:value={newEstimate}
			placeholder="Min"
			class="w-20"
			aria-label="Estimated minutes"
		/>
		<DatePicker
			name="plannedDate"
			bind:value={newPlannedDate}
			placeholder="Date"
			class="w-40"
			ariaLabel="Planned date"
		/>
		<Select.Root type="single" bind:value={newTimeSlot}>
			<Select.Trigger class="w-32">
				<span data-slot="select-value">{TIME_SLOT_META[newTimeSlot].label}</span>
			</Select.Trigger>
			<Select.Content>
				{#each TIME_SLOTS as slot (slot)}
					<Select.Item value={slot} label={TIME_SLOT_META[slot].label} />
				{/each}
			</Select.Content>
		</Select.Root>
		<Button type="submit" size="sm" disabled={adding}>
			<Plus class="size-4" />
			{m.common_add()}
		</Button>
	</form>

	{#if displayedTodos.length === 0}
		<p class="py-6 text-center text-sm text-muted-foreground">
			{showDone ? 'No completed todos yet.' : m.todos_empty()}
		</p>
	{:else}
		<div class="divide-y border-t">
			{#each displayedTodos as todo (todo.id)}
				{@const isTrackingThis = activeTodoId === todo.id}
				<div class="flex flex-wrap items-center justify-between gap-3 py-3">
					<div class="flex min-w-0 flex-1 items-start gap-2.5">
						<Checkbox
							checked={todo.status === 'DONE'}
							onCheckedChange={() => triggerToggle(todo)}
							class="mt-0.5"
						/>
						<div class="min-w-0 flex-1 space-y-1">
							<div class="flex flex-wrap items-center gap-2">
								<a
									href="/activities/{activityId}/todos/{todo.id}"
									class="text-sm font-medium hover:underline {todo.status === 'DONE'
										? 'text-muted-foreground line-through'
										: ''}"
								>
									{todo.title}
								</a>
								{#if isTrackingThis}
									<Badge
										variant="outline"
										class="border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
									>
										Tracking now
									</Badge>
								{/if}
							</div>

							<div class="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
								{#if todo.estimatedMinutes}
									<span class="inline-flex items-center gap-1 font-mono tabular-nums">
										<Clock class="size-3" />
										Est. {todo.estimatedMinutes}m
									</span>
								{/if}
								{#if todo.trackedSeconds > 0}
									<span
										class="inline-flex items-center gap-1 font-mono font-medium text-foreground tabular-nums"
									>
										Tracked {formatDuration(todo.trackedSeconds)}
									</span>
								{/if}
								{#if todo.plannedDate}
									<span class="inline-flex items-center gap-1 font-mono tabular-nums">
										<Calendar class="size-3" />
										{todo.plannedDate}
										{#if todo.preferredTime}
											· {todo.preferredTime}
										{:else if todo.timeSlot !== 'FLEXIBLE'}
											· {TIME_SLOT_META[todo.timeSlot].label}
										{/if}
									</span>
								{/if}
							</div>
						</div>
					</div>

					<div class="flex shrink-0 items-center gap-1">
						{#if todo.status !== 'DONE' && !isTrackingThis}
							<Button
								variant="outline"
								size="xs"
								disabled={timerFlow.busy}
								onclick={() =>
									timerFlow.requestStart({
										activityId,
										activityName,
										focusLevel: todo.focusLevel ?? activityFocusLevel,
										preselectedTodoId: todo.id
									})}
							>
								<Play class="size-3" />
								{m.activities_start()}
							</Button>
						{/if}

						<Button
							variant="ghost"
							size="icon-sm"
							class="text-muted-foreground hover:text-destructive"
							onclick={() => triggerDelete(todo.id)}
							aria-label={m.common_delete()}
						>
							<Trash2 class="size-4" />
						</Button>
					</div>
				</div>
			{/each}
		</div>
	{/if}
</section>
