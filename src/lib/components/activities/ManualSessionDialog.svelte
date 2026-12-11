<script lang="ts">
	import { enhance } from '$app/forms';
	import { toast } from 'svelte-sonner';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import Combobox, { type ComboboxOption } from '#lib/components/shared/Combobox.svelte';
	import DatePicker from '#lib/components/shared/DatePicker.svelte';
	import TimePicker from '#lib/components/shared/TimePicker.svelte';
	import { submitFormOnModEnter } from '#lib/shortcuts/dialog.js';
	import type { ActivitySessionRow } from '#lib/server/services/activity.service.js';
	import * as m from '#lib/paraglide/messages.js';

	interface Props {
		open: boolean;
		todos?: Array<{ id: string; title: string }>;
		editing?: ActivitySessionRow | null;
		onClose: () => void;
	}

	let { open = $bindable(), todos = [], editing = null, onClose }: Props = $props();

	let startDate = $state('');
	let startTime = $state('09:00');
	let endDate = $state('');
	let endTime = $state('10:00');
	let todoId = $state('__none__');
	let notes = $state('');
	let submitting = $state(false);
	let formEl = $state<HTMLFormElement | undefined>(undefined);

	let todoOptions = $derived<ComboboxOption[]>([
		{ value: '__none__', label: m.common_none() },
		...todos.map((t) => ({ value: t.id, label: t.title }))
	]);

	function splitLocalDateTime(date: Date): { date: string; time: string } {
		const pad = (n: number) => String(n).padStart(2, '0');
		return {
			date: `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`,
			time: `${pad(date.getHours())}:${pad(date.getMinutes())}`
		};
	}

	function combineToIso(d: string, t: string): string {
		if (!d || !t) return '';
		const parsed = new Date(`${d}T${t}`);
		return Number.isNaN(parsed.getTime()) ? '' : parsed.toISOString();
	}

	$effect(() => {
		if (open) {
			if (editing) {
				const s = splitLocalDateTime(new Date(editing.startAt));
				const e = splitLocalDateTime(editing.endAt ? new Date(editing.endAt) : new Date());
				startDate = s.date;
				startTime = s.time;
				endDate = e.date;
				endTime = e.time;
				todoId = editing.todoId || '__none__';
				notes = editing.notes ?? '';
			} else {
				const now = new Date();
				const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);
				const s = splitLocalDateTime(oneHourAgo);
				const e = splitLocalDateTime(now);
				startDate = s.date;
				startTime = s.time;
				endDate = e.date;
				endTime = e.time;
				todoId = '__none__';
				notes = '';
			}
		}
	});

	let startIso = $derived(combineToIso(startDate, startTime));
	let endIso = $derived(combineToIso(endDate, endTime));
</script>

<Dialog.Root bind:open>
	<Dialog.Content onkeydown={(e) => submitFormOnModEnter(e, formEl)} class="sm:max-w-lg">
		<Dialog.Header>
			<Dialog.Title>
				{editing ? m.activity_details_edit_session() : m.activity_details_add_session()}
			</Dialog.Title>
		</Dialog.Header>

		<form
			bind:this={formEl}
			method="POST"
			action={editing ? '?/editSession' : '?/addSession'}
			use:enhance={() => {
				submitting = true;
				return async ({ result, update }) => {
					submitting = false;
					if (result.type === 'success') {
						toast(
							editing
								? m.activity_details_session_updated_toast()
								: m.activity_details_session_added_toast()
						);
						onClose();
					} else if (result.type === 'failure') {
						toast.error(String(result.data?.error ?? m.activity_details_session_save_error()));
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
				<Label for="sess-start-date">{m.activity_details_start_time()}</Label>
				<div class="grid grid-cols-2 gap-2.5">
					<DatePicker
						id="sess-start-date"
						bind:value={startDate}
						clearable={false}
						class="w-full"
					/>
					<TimePicker bind:value={startTime} clearable={false} class="w-full" />
				</div>
			</div>

			<div class="space-y-1.5">
				<Label for="sess-end-date">{m.activity_details_end_time()}</Label>
				<div class="grid grid-cols-2 gap-2.5">
					<DatePicker id="sess-end-date" bind:value={endDate} clearable={false} class="w-full" />
					<TimePicker bind:value={endTime} clearable={false} class="w-full" />
				</div>
			</div>

			{#if todos.length > 0}
				<div class="space-y-1.5">
					<Label for="sess-todo">
						{m.activity_details_session_todo_optional({ optional: m.common_optional() })}
					</Label>
					<Combobox
						id="sess-todo"
						bind:value={todoId}
						options={todoOptions}
						placeholder={m.common_none()}
						searchPlaceholder={m.calendar_search_todos()}
						class="w-full"
					/>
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
					placeholder={m.activity_details_session_notes_placeholder()}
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
