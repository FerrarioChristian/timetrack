<script lang="ts">
	import { enhance } from '$app/forms';
	import { goto, invalidateAll } from '$app/navigation';
	import Plus from '@lucide/svelte/icons/plus';
	import Play from '@lucide/svelte/icons/play';
	import Check from '@lucide/svelte/icons/check';
	import RotateCcw from '@lucide/svelte/icons/rotate-ccw';
	import CalendarArrowUp from '@lucide/svelte/icons/calendar-arrow-up';
	import CalendarDays from '@lucide/svelte/icons/calendar-days';
	import ExternalLink from '@lucide/svelte/icons/external-link';
	import MoreHorizontal from '@lucide/svelte/icons/more-horizontal';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import Clock from '@lucide/svelte/icons/clock';
	import Calendar from '@lucide/svelte/icons/calendar';
	import { toast } from 'svelte-sonner';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import * as DropdownMenu from '#lib/components/ui/dropdown-menu/index.js';
	import * as ContextMenu from '#lib/components/ui/context-menu/index.js';
	import * as Select from '#lib/components/ui/select/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Checkbox } from '#lib/components/ui/checkbox/index.js';
	import DatePicker from '#lib/components/shared/DatePicker.svelte';
	import ShortcutHint from '#lib/components/shared/ShortcutHint.svelte';
	import { useShortcuts } from '#lib/stores/commands.svelte.js';
	import { createListNavigation, SHORTCUT_ROW_CLASS } from '#lib/stores/list-navigation.svelte.js';
	import { TIME_SLOTS, TIME_SLOT_META, type FocusLevel, type TimeSlot } from '#lib/utils/focus.js';
	import { addDays } from '#lib/utils/date.js';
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
	let newTitleInputEl = $state<HTMLInputElement | null>(null);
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

	let postponeTarget = $state<ActivityTodoView | null>(null);
	let postponeDate = $state('');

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

	function tomorrowStr(): string {
		const now = new Date();
		const pad = (n: number) => String(n).padStart(2, '0');
		const todayLocal = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
		return addDays(todayLocal, 1);
	}

	async function rescheduleTodoTo(todo: ActivityTodoView, targetDate: string, label: string) {
		const prevDate = todo.plannedDate;
		const ok = await postJson(`/api/todos/${todo.id}/reschedule`, { plannedDate: targetDate });
		if (ok) {
			postponeTarget = null;
			await invalidateAll();
			toastWithUndo(
				`Scheduled "${todo.title}" for ${label}`,
				() => postJson(`/api/todos/${todo.id}/reschedule`, { plannedDate: prevDate }),
				{ undoSuccessMessage: `Restored schedule for "${todo.title}"` }
			);
		} else {
			toast.error('Could not reschedule todo');
		}
	}

	function startTodoTimer(todo: ActivityTodoView) {
		timerFlow.requestStart({
			activityId,
			activityName,
			focusLevel: todo.focusLevel ?? activityFocusLevel,
			preselectedTodoId: todo.id
		});
	}

	const todoNav = createListNavigation({
		getItems: () => displayedTodos,
		getId: (t) => t.id,
		onOpen: (t) => {
			void goto(`/activities/${activityId}/todos/${t.id}`);
		}
	});

	useShortcuts({
		'page.create': {
			run: () => {
				newTitleInputEl?.focus();
				newTitleInputEl?.scrollIntoView({ block: 'nearest' });
			},
			label: () => m.todos_add_placeholder()
		}
	});

	useShortcuts(
		{
			'today.complete': () => {
				if (todoNav.selectedItem) triggerToggle(todoNav.selectedItem);
			},
			'workspace.timer': {
				run: () => {
					if (todoNav.selectedItem) startTodoTimer(todoNav.selectedItem);
				},
				when: () =>
					Boolean(
						todoNav.selectedItem &&
						todoNav.selectedItem.status !== 'DONE' &&
						activeTodoId !== todoNav.selectedItem.id
					)
			},
			'today.postponeTomorrow': {
				run: () => {
					if (todoNav.selectedItem) {
						void rescheduleTodoTo(todoNav.selectedItem, tomorrowStr(), 'tomorrow');
					}
				},
				when: () => Boolean(todoNav.selectedItem && todoNav.selectedItem.status !== 'DONE')
			},
			'today.postponeDate': {
				run: () => {
					if (todoNav.selectedItem) {
						postponeTarget = todoNav.selectedItem;
						postponeDate = todoNav.selectedItem.plannedDate ?? '';
					}
				},
				when: () => Boolean(todoNav.selectedItem && todoNav.selectedItem.status !== 'DONE')
			}
		},
		{ when: () => todoNav.selectedItem !== null }
	);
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
			bind:ref={newTitleInputEl}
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
				<ContextMenu.Root>
					<ContextMenu.Trigger>
						{#snippet child({ props })}
							<div
								{...props}
								data-shortcut-row={todo.id}
								data-selected={todoNav.isSelected(todo.id) ? 'true' : undefined}
								onclick={() => todoNav.select(todo.id)}
								class="-mx-2 flex flex-wrap items-center justify-between gap-3 rounded-lg px-2 py-3 transition-colors {SHORTCUT_ROW_CLASS}"
							>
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
											onclick={() => startTodoTimer(todo)}
										>
											<Play class="size-3" />
											{m.activities_start()}
										</Button>
									{/if}

									<DropdownMenu.Root>
										<DropdownMenu.Trigger>
											{#snippet child({ props })}
												<Button
													{...props}
													variant="ghost"
													size="icon-sm"
													class="text-muted-foreground"
													aria-label={m.common_actions()}
												>
													<MoreHorizontal class="size-4" />
												</Button>
											{/snippet}
										</DropdownMenu.Trigger>
										<DropdownMenu.Content align="end">
											<DropdownMenu.Item onclick={() => triggerToggle(todo)}>
												{#if todo.status === 'DONE'}
													<RotateCcw class="size-4" />
													Reopen todo
												{:else}
													<Check class="size-4 text-emerald-600" />
													Mark done
												{/if}
												<DropdownMenu.Shortcut>
													<ShortcutHint id="today.complete" variant="menu" />
												</DropdownMenu.Shortcut>
											</DropdownMenu.Item>
											{#if todo.status !== 'DONE'}
												<DropdownMenu.Item
													onclick={() => rescheduleTodoTo(todo, tomorrowStr(), 'tomorrow')}
												>
													<CalendarArrowUp class="size-4" />
													Postpone to tomorrow
													<DropdownMenu.Shortcut>
														<ShortcutHint id="today.postponeTomorrow" variant="menu" />
													</DropdownMenu.Shortcut>
												</DropdownMenu.Item>
												<DropdownMenu.Item
													onclick={() => {
														postponeTarget = todo;
														postponeDate = todo.plannedDate ?? '';
													}}
												>
													<CalendarDays class="size-4" />
													Postpone until date...
													<DropdownMenu.Shortcut>
														<ShortcutHint id="today.postponeDate" variant="menu" />
													</DropdownMenu.Shortcut>
												</DropdownMenu.Item>
											{/if}
											<DropdownMenu.Item
												onclick={() => goto(`/activities/${activityId}/todos/${todo.id}`)}
											>
												<ExternalLink class="size-4" />
												Open details
												<DropdownMenu.Shortcut>
													<ShortcutHint id="list.open" variant="menu" />
												</DropdownMenu.Shortcut>
											</DropdownMenu.Item>
											<DropdownMenu.Separator />
											<DropdownMenu.Item
												variant="destructive"
												onclick={() => triggerDelete(todo.id)}
											>
												<Trash2 class="size-4" />
												{m.common_delete()}
											</DropdownMenu.Item>
										</DropdownMenu.Content>
									</DropdownMenu.Root>
								</div>
							</div>
						{/snippet}
					</ContextMenu.Trigger>

					<ContextMenu.Content>
						{#if todo.status !== 'DONE' && !isTrackingThis}
							<ContextMenu.Item onclick={() => startTodoTimer(todo)}>
								<Play class="size-4" />
								Start Timer
								<ContextMenu.Shortcut>
									<ShortcutHint id="workspace.timer" variant="menu" />
								</ContextMenu.Shortcut>
							</ContextMenu.Item>
						{/if}
						<ContextMenu.Item onclick={() => triggerToggle(todo)}>
							{#if todo.status === 'DONE'}
								<RotateCcw class="size-4" />
								Reopen todo
							{:else}
								<Check class="size-4 text-emerald-600" />
								Mark done
							{/if}
							<ContextMenu.Shortcut>
								<ShortcutHint id="today.complete" variant="menu" />
							</ContextMenu.Shortcut>
						</ContextMenu.Item>
						<ContextMenu.Item onclick={() => goto(`/activities/${activityId}/todos/${todo.id}`)}>
							<ExternalLink class="size-4" />
							Open details
							<ContextMenu.Shortcut>
								<ShortcutHint id="list.open" variant="menu" />
							</ContextMenu.Shortcut>
						</ContextMenu.Item>
						{#if todo.status !== 'DONE'}
							<ContextMenu.Separator />
							<ContextMenu.Item onclick={() => rescheduleTodoTo(todo, tomorrowStr(), 'tomorrow')}>
								<CalendarArrowUp class="size-4" />
								Postpone to tomorrow
								<ContextMenu.Shortcut>
									<ShortcutHint id="today.postponeTomorrow" variant="menu" />
								</ContextMenu.Shortcut>
							</ContextMenu.Item>
							<ContextMenu.Item
								onclick={() => {
									postponeTarget = todo;
									postponeDate = todo.plannedDate ?? '';
								}}
							>
								<CalendarDays class="size-4" />
								Postpone until date...
								<ContextMenu.Shortcut>
									<ShortcutHint id="today.postponeDate" variant="menu" />
								</ContextMenu.Shortcut>
							</ContextMenu.Item>
						{/if}
						<ContextMenu.Separator />
						<ContextMenu.Item variant="destructive" onclick={() => triggerDelete(todo.id)}>
							<Trash2 class="size-4" />
							{m.common_delete()}
						</ContextMenu.Item>
					</ContextMenu.Content>
				</ContextMenu.Root>
			{/each}
		</div>
	{/if}
</section>

<Dialog.Root
	open={postponeTarget !== null}
	onOpenChange={(isOpen) => {
		if (!isOpen) postponeTarget = null;
	}}
>
	<Dialog.Content class="sm:max-w-md">
		<Dialog.Header>
			<Dialog.Title>Reschedule "{postponeTarget?.title ?? ''}"</Dialog.Title>
			<Dialog.Description>Choose the planned date for this todo.</Dialog.Description>
		</Dialog.Header>
		<div class="space-y-2 py-2">
			<Label>Planned date</Label>
			<DatePicker bind:value={postponeDate} placeholder="Pick a date..." class="w-full" />
		</div>
		<Dialog.Footer>
			<Button type="button" variant="ghost" onclick={() => (postponeTarget = null)}>
				{m.common_cancel()}
			</Button>
			<Button
				type="button"
				disabled={!postponeTarget || !postponeDate}
				onclick={() => {
					if (postponeTarget && postponeDate) {
						rescheduleTodoTo(postponeTarget, postponeDate, postponeDate);
					}
				}}
			>
				Save date
			</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>
