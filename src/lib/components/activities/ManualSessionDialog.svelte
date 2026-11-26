<script lang="ts">
	import { enhance } from '$app/forms';
	import { toast } from 'svelte-sonner';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import * as Select from '#lib/components/ui/select/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import type { ActivitySessionRow } from '#lib/server/services/activity.service.js';
	import * as m from '#lib/paraglide/messages.js';

	interface Props {
		open: boolean;
		todos?: Array<{ id: string; title: string }>;
		editing?: ActivitySessionRow | null;
		onClose: () => void;
	}

	let { open = $bindable(), todos = [], editing = null, onClose }: Props = $props();

	let startLocal = $state('');
	let endLocal = $state('');
	let todoId = $state('__none__');
	let notes = $state('');
	let submitting = $state(false);

	let selectedTodoLabel = $derived(
		todoId === '__none__'
			? m.common_none()
			: (todos.find((t) => t.id === todoId)?.title ?? m.common_none())
	);

	function toDateTimeLocal(date: Date): string {
		const pad = (n: number) => String(n).padStart(2, '0');
		return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
	}

	$effect(() => {
		if (open) {
			if (editing) {
				startLocal = toDateTimeLocal(new Date(editing.startAt));
				endLocal = editing.endAt
					? toDateTimeLocal(new Date(editing.endAt))
					: toDateTimeLocal(new Date());
				todoId = editing.todoId || '__none__';
				notes = editing.notes ?? '';
			} else {
				const now = new Date();
				const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);
				startLocal = toDateTimeLocal(oneHourAgo);
				endLocal = toDateTimeLocal(now);
				todoId = '__none__';
				notes = '';
			}
		}
	});

	let startIso = $derived(startLocal ? new Date(startLocal).toISOString() : '');
	let endIso = $derived(endLocal ? new Date(endLocal).toISOString() : '');
</script>

<Dialog.Root bind:open>
	<Dialog.Content class="sm:max-w-md">
		<Dialog.Header>
			<Dialog.Title>
				{editing ? m.activity_details_edit_session() : m.activity_details_add_session()}
			</Dialog.Title>
		</Dialog.Header>

		<form
			method="POST"
			action={editing ? '?/editSession' : '?/addSession'}
			use:enhance={() => {
				submitting = true;
				return async ({ result, update }) => {
					submitting = false;
					if (result.type === 'success') {
						toast.success(editing ? 'Session updated' : 'Session added');
						onClose();
					} else if (result.type === 'failure') {
						toast.error(String(result.data?.error ?? 'Could not save session'));
					}
					await update();
				};
			}}
			class="space-y-4 pt-2"
		>
			{#if editing}
				<input type="hidden" name="sessionId" value={editing.id} />
			{/if}
			<input type="hidden" name="startAt" value={startIso} />
			<input type="hidden" name="endAt" value={endIso} />
			<input type="hidden" name="todoId" value={todoId === '__none__' ? '' : todoId} />

			<div class="space-y-1.5">
				<Label for="sess-start">{m.activity_details_start_time()}</Label>
				<Input id="sess-start" type="datetime-local" required bind:value={startLocal} />
			</div>

			<div class="space-y-1.5">
				<Label for="sess-end">{m.activity_details_end_time()}</Label>
				<Input id="sess-end" type="datetime-local" required bind:value={endLocal} />
			</div>

			{#if todos.length > 0}
				<div class="space-y-1.5">
					<Label for="sess-todo">Project todo ({m.common_optional()})</Label>
					<Select.Root type="single" bind:value={todoId}>
						<Select.Trigger id="sess-todo" class="w-full">
							<span data-slot="select-value">{selectedTodoLabel}</span>
						</Select.Trigger>
						<Select.Content>
							<Select.Item value="__none__" label={m.common_none()} />
							{#each todos as t (t.id)}
								<Select.Item value={t.id} label={t.title} />
							{/each}
						</Select.Content>
					</Select.Root>
				</div>
			{/if}

			<div class="space-y-1.5">
				<Label for="sess-notes">{m.common_notes()} ({m.common_optional()})</Label>
				<Textarea
					id="sess-notes"
					name="notes"
					rows={2}
					maxlength={500}
					bind:value={notes}
					placeholder="What did you focus on?"
				/>
			</div>

			<Dialog.Footer class="pt-2">
				<Button type="button" variant="ghost" onclick={onClose}>{m.common_cancel()}</Button>
				<Button type="submit" disabled={submitting}>
					{editing ? m.common_save() : m.common_add()}
				</Button>
			</Dialog.Footer>
		</form>
	</Dialog.Content>
</Dialog.Root>
