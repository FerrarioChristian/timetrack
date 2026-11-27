<script lang="ts">
	import { enhance } from '$app/forms';
	import Briefcase from '@lucide/svelte/icons/briefcase';
	import CalendarClock from '@lucide/svelte/icons/calendar-clock';
	import CheckSquare from '@lucide/svelte/icons/check-square';
	import { toast } from 'svelte-sonner';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import Combobox, { type ComboboxOption } from '#lib/components/shared/Combobox.svelte';
	import DatePicker from '#lib/components/shared/DatePicker.svelte';
	import TimePicker from '#lib/components/shared/TimePicker.svelte';
	import type { DailyPlanType } from '#lib/server/db/schema.js';
	import * as m from '#lib/paraglide/messages.js';

	export interface PlanItemFormData {
		id?: string;
		date: string;
		title: string;
		itemType: DailyPlanType;
		plannedMinutes?: number | null;
		activityId?: string | null;
		startTime?: string | null;
		notes?: string | null;
	}

	interface Props {
		open: boolean;
		defaultDate: string;
		activities: Array<{ id: string; name: string }>;
		editing?: PlanItemFormData | null;
		onClose: () => void;
	}

	let { open = $bindable(), defaultDate, activities, editing = null, onClose }: Props = $props();

	let date = $state('');
	let itemType = $state<DailyPlanType>('WORK_TARGET');
	let title = $state('');
	let plannedHours = $state(2);
	let activityId = $state('__none__');
	let startTime = $state('');
	let notes = $state('');
	let submitting = $state(false);

	let activityOptions = $derived<ComboboxOption[]>([
		{ value: '__none__', label: m.common_none() },
		...activities.map((act) => ({ value: act.id, label: act.name }))
	]);

	$effect(() => {
		if (open) {
			if (editing) {
				date = editing.date;
				itemType = editing.itemType;
				title = editing.title;
				plannedHours = editing.plannedMinutes
					? Math.round((editing.plannedMinutes / 60) * 2) / 2
					: 2;
				activityId = editing.activityId || '__none__';
				startTime = editing.startTime ?? '';
				notes = editing.notes ?? '';
			} else {
				date = defaultDate;
				itemType = 'WORK_TARGET';
				title = '';
				plannedHours = 2;
				activityId = '__none__';
				startTime = '';
				notes = '';
			}
		}
	});
</script>

<Dialog.Root bind:open>
	<Dialog.Content class="sm:max-w-lg">
		<Dialog.Header>
			<Dialog.Title>
				{editing?.id ? m.calendar_edit_item() : m.calendar_new_item()}
			</Dialog.Title>
		</Dialog.Header>

		<form
			method="POST"
			action={editing?.id ? '?/updatePlanItem' : '?/createPlanItem'}
			use:enhance={() => {
				submitting = true;
				return async ({ result, update }) => {
					submitting = false;
					if (result.type === 'success') {
						toast.success(editing?.id ? 'Plan item updated' : 'Plan item added');
						onClose();
					} else if (result.type === 'failure') {
						toast.error(String(result.data?.error ?? 'Could not save plan item'));
					}
					await update();
				};
			}}
			class="space-y-4 pt-2"
		>
			{#if editing?.id}
				<input type="hidden" name="id" value={editing.id} />
			{/if}
			<input type="hidden" name="itemType" value={itemType} />

			<div class="grid grid-cols-3 gap-2">
				<button
					type="button"
					onclick={() => (itemType = 'WORK_TARGET')}
					class="flex flex-col items-center gap-1.5 rounded-xl border p-2.5 text-center text-xs font-medium transition-colors {itemType ===
					'WORK_TARGET'
						? 'border-blue-500 bg-blue-500/10 text-blue-700 dark:text-blue-300'
						: 'border-border hover:bg-muted/40'}"
				>
					<Briefcase class="size-4" />
					<span>{m.calendar_type_work_target()}</span>
				</button>

				<button
					type="button"
					onclick={() => (itemType = 'EVENT')}
					class="flex flex-col items-center gap-1.5 rounded-xl border p-2.5 text-center text-xs font-medium transition-colors {itemType ===
					'EVENT'
						? 'border-violet-500 bg-violet-500/10 text-violet-700 dark:text-violet-300'
						: 'border-border hover:bg-muted/40'}"
				>
					<CalendarClock class="size-4" />
					<span>{m.calendar_type_event()}</span>
				</button>

				<button
					type="button"
					onclick={() => (itemType = 'PERSONAL')}
					class="flex flex-col items-center gap-1.5 rounded-xl border p-2.5 text-center text-xs font-medium transition-colors {itemType ===
					'PERSONAL'
						? 'border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
						: 'border-border hover:bg-muted/40'}"
				>
					<CheckSquare class="size-4" />
					<span>{m.calendar_type_personal()}</span>
				</button>
			</div>

			<div class="grid grid-cols-2 gap-3">
				<div class="space-y-1.5">
					<Label for="plan-date">{m.common_date()}</Label>
					<DatePicker
						id="plan-date"
						name="date"
						bind:value={date}
						clearable={false}
						class="w-full"
					/>
				</div>

				{#if itemType === 'WORK_TARGET'}
					<div class="space-y-1.5">
						<Label for="plan-hours">{m.calendar_planned_hours()}</Label>
						<Input
							id="plan-hours"
							name="plannedHours"
							type="number"
							min={0.5}
							max={24}
							step={0.5}
							required
							bind:value={plannedHours}
						/>
					</div>
				{:else}
					<div class="space-y-1.5">
						<Label for="plan-time">{m.calendar_start_time()}</Label>
						<TimePicker
							id="plan-time"
							name="startTime"
							bind:value={startTime}
							placeholder="Optional"
							class="w-full"
						/>
					</div>
				{/if}
			</div>

			<div class="space-y-1.5">
				<Label for="plan-title">{m.common_title()}</Label>
				<Input
					id="plan-title"
					name="title"
					required
					maxlength={140}
					bind:value={title}
					placeholder={itemType === 'WORK_TARGET'
						? '4h Deep Work — Backend API'
						: 'Dentist appointment / Team sync'}
				/>
			</div>

			{#if itemType === 'WORK_TARGET'}
				<div class="space-y-1.5">
					<Label for="plan-act">{m.routines_linked_activity()} ({m.common_optional()})</Label>
					<input
						type="hidden"
						name="activityId"
						value={activityId === '__none__' ? '' : activityId}
					/>
					<Combobox
						id="plan-act"
						bind:value={activityId}
						options={activityOptions}
						placeholder={m.common_none()}
						searchPlaceholder="Search activities..."
						class="w-full"
					/>
				</div>
			{/if}

			<div class="space-y-1.5">
				<Label for="plan-notes">{m.common_notes()} ({m.common_optional()})</Label>
				<Textarea id="plan-notes" name="notes" rows={2} maxlength={1000} bind:value={notes} />
			</div>

			<Dialog.Footer class="pt-2">
				<Button type="button" variant="ghost" onclick={onClose}>{m.common_cancel()}</Button>
				<Button type="submit" disabled={submitting}>
					{editing?.id ? m.common_save() : m.common_create()}
				</Button>
			</Dialog.Footer>
		</form>
	</Dialog.Content>
</Dialog.Root>
