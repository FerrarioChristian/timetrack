<script lang="ts">
	import { enhance } from '$app/forms';
	import Plus from '@lucide/svelte/icons/plus';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import ArrowUp from '@lucide/svelte/icons/arrow-up';
	import ArrowDown from '@lucide/svelte/icons/arrow-down';
	import { toast } from 'svelte-sonner';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import * as Select from '#lib/components/ui/select/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import {
		FOCUS_LEVELS,
		FOCUS_LEVEL_META,
		TIME_SLOTS,
		TIME_SLOT_META,
		type FocusLevel,
		type TimeSlot
	} from '#lib/utils/focus.js';
	import type { RoutineGroupView } from '#lib/server/services/routine-group.service.js';
	import type { RoutineView } from '#lib/server/services/routine.service.js';
	import * as m from '#lib/paraglide/messages.js';

	interface Props {
		open: boolean;
		groups: RoutineGroupView[];
		activities: Array<{ id: string; name: string }>;
		editing?: RoutineView | null;
		onClose: () => void;
	}

	const WEEKDAYS = [
		{ id: 1, label: 'Mon' },
		{ id: 2, label: 'Tue' },
		{ id: 3, label: 'Wed' },
		{ id: 4, label: 'Thu' },
		{ id: 5, label: 'Fri' },
		{ id: 6, label: 'Sat' },
		{ id: 7, label: 'Sun' }
	];

	let { open = $bindable(), groups, activities, editing = null, onClose }: Props = $props();

	let name = $state('');
	let description = $state('');
	let groupId = $state('__new__');
	let newGroupName = $state('');
	let focusLevel = $state<FocusLevel>('LOW');
	let timeSlot = $state<TimeSlot>('FLEXIBLE');
	let preferredTime = $state('');
	let estimatedMinutes = $state(10);
	let recurrenceType = $state<'DAYS_INTERVAL' | 'WEEKLY_DAYS'>('DAYS_INTERVAL');
	let frequencyDays = $state(7);
	let selectedWeekdays = $state<number[]>([1]);
	let activityId = $state('__none__');
	let checklistItems = $state<string[]>([]);
	let newStepText = $state('');
	let submitting = $state(false);

	let selectedGroupLabel = $derived(
		groupId === '__new__'
			? `+ ${m.routines_group_new()}`
			: (groups.find((g) => g.id === groupId)?.name ?? `+ ${m.routines_group_new()}`)
	);

	let selectedFocusLabel = $derived(FOCUS_LEVEL_META[focusLevel].label);
	let selectedTimeSlotLabel = $derived(TIME_SLOT_META[timeSlot].label);

	let selectedActivityLabel = $derived(
		activityId === '__none__'
			? m.common_none()
			: (activities.find((a) => a.id === activityId)?.name ?? m.common_none())
	);

	$effect(() => {
		if (open) {
			if (editing) {
				name = editing.name;
				description = editing.description ?? '';
				groupId = editing.groupId;
				newGroupName = '';
				focusLevel = editing.focusLevel;
				timeSlot = editing.timeSlot;
				preferredTime = editing.preferredTime ?? '';
				estimatedMinutes = editing.estimatedMinutes;
				recurrenceType = editing.recurrenceType;
				frequencyDays = editing.frequencyDays ?? 7;
				selectedWeekdays = editing.targetDaysOfWeek?.length ? [...editing.targetDaysOfWeek] : [1];
				activityId = editing.activityId || '__none__';
				checklistItems = editing.checklistItems.map((i) => i.label);
			} else {
				name = '';
				description = '';
				groupId = groups[0]?.id ?? '__new__';
				newGroupName = '';
				focusLevel = 'LOW';
				timeSlot = 'FLEXIBLE';
				preferredTime = '';
				estimatedMinutes = 10;
				recurrenceType = 'DAYS_INTERVAL';
				frequencyDays = 7;
				selectedWeekdays = [1, 4];
				activityId = '__none__';
				checklistItems = [];
			}
			newStepText = '';
		}
	});

	function toggleWeekday(day: number) {
		if (selectedWeekdays.includes(day)) {
			if (selectedWeekdays.length > 1) {
				selectedWeekdays = selectedWeekdays.filter((d) => d !== day);
			}
		} else {
			selectedWeekdays = [...selectedWeekdays, day].sort((a, b) => a - b);
		}
	}

	function addChecklistStep() {
		const trimmed = newStepText.trim();
		if (!trimmed) return;
		checklistItems = [...checklistItems, trimmed];
		newStepText = '';
	}

	function moveStep(index: number, delta: -1 | 1) {
		const target = index + delta;
		if (target < 0 || target >= checklistItems.length) return;
		const copy = [...checklistItems];
		[copy[index], copy[target]] = [copy[target], copy[index]];
		checklistItems = copy;
	}

	function removeStep(index: number) {
		checklistItems = checklistItems.filter((_, i) => i !== index);
	}
</script>

<Dialog.Root bind:open>
	<Dialog.Content class="max-h-[90vh] overflow-y-auto sm:max-w-lg">
		<Dialog.Header>
			<Dialog.Title>{editing ? m.routines_edit() : m.routines_new()}</Dialog.Title>
		</Dialog.Header>

		<form
			method="POST"
			action={editing ? '?/update' : '?/create'}
			use:enhance={() => {
				submitting = true;
				return async ({ result, update }) => {
					submitting = false;
					if (result.type === 'success') {
						toast.success(editing ? 'Routine updated' : 'Routine created');
						onClose();
					} else if (result.type === 'failure') {
						toast.error(String(result.data?.error ?? 'Could not save routine'));
					}
					await update();
				};
			}}
			class="space-y-4 pt-2"
		>
			{#if editing}
				<input type="hidden" name="id" value={editing.id} />
			{/if}
			<input type="hidden" name="groupId" value={groupId === '__new__' ? '' : groupId} />
			<input type="hidden" name="focusLevel" value={focusLevel} />
			<input type="hidden" name="timeSlot" value={timeSlot} />
			<input type="hidden" name="recurrenceType" value={recurrenceType} />
			<input type="hidden" name="targetDaysOfWeek" value={JSON.stringify(selectedWeekdays)} />
			<input type="hidden" name="checklistItems" value={JSON.stringify(checklistItems)} />

			<div class="space-y-1.5">
				<Label for="rt-name">{m.common_name()}</Label>
				<Input
					id="rt-name"
					name="name"
					required
					maxlength={120}
					bind:value={name}
					placeholder="Clean Bathroom (Core)"
				/>
			</div>

			<div class="grid grid-cols-2 gap-3">
				<div class="space-y-1.5">
					<Label for="rt-group">{m.routines_session_group()}</Label>
					<Select.Root type="single" bind:value={groupId}>
						<Select.Trigger id="rt-group" class="w-full">
							<span data-slot="select-value">{selectedGroupLabel}</span>
						</Select.Trigger>
						<Select.Content>
							{#each groups as grp (grp.id)}
								<Select.Item value={grp.id} label={grp.name} />
							{/each}
							<Select.Item value="__new__" label={`+ ${m.routines_group_new()}`} />
						</Select.Content>
					</Select.Root>
				</div>

				<div class="space-y-1.5">
					<Label for="rt-est">{m.routines_estimated_minutes()}</Label>
					<Input
						id="rt-est"
						name="estimatedMinutes"
						type="number"
						min={1}
						max={360}
						required
						bind:value={estimatedMinutes}
					/>
				</div>
			</div>

			{#if groupId === '__new__'}
				<div class="space-y-1.5">
					<Label for="rt-new-group">New group name</Label>
					<Input
						id="rt-new-group"
						name="newGroupName"
						required
						maxlength={80}
						bind:value={newGroupName}
						placeholder="e.g. House — Bathroom"
					/>
				</div>
			{/if}

			<div class="grid grid-cols-3 gap-3">
				<div class="space-y-1.5">
					<Label for="rt-focus">{m.focus_level()}</Label>
					<Select.Root type="single" bind:value={focusLevel}>
						<Select.Trigger id="rt-focus" class="w-full">
							<span data-slot="select-value" class="flex items-center gap-1.5">
								<span class="size-2 rounded-full {FOCUS_LEVEL_META[focusLevel].dotClass}"></span>
								{selectedFocusLabel}
							</span>
						</Select.Trigger>
						<Select.Content>
							{#each FOCUS_LEVELS as lvl (lvl)}
								<Select.Item value={lvl} label={FOCUS_LEVEL_META[lvl].label}>
									<span class="flex items-center gap-2">
										<span class="size-2 rounded-full {FOCUS_LEVEL_META[lvl].dotClass}"></span>
										{FOCUS_LEVEL_META[lvl].label}
									</span>
								</Select.Item>
							{/each}
						</Select.Content>
					</Select.Root>
				</div>

				<div class="space-y-1.5">
					<Label for="rt-slot">{m.time_slot()}</Label>
					<Select.Root type="single" bind:value={timeSlot}>
						<Select.Trigger id="rt-slot" class="w-full">
							<span data-slot="select-value">{selectedTimeSlotLabel}</span>
						</Select.Trigger>
						<Select.Content>
							{#each TIME_SLOTS as slot (slot)}
								<Select.Item value={slot} label={TIME_SLOT_META[slot].label} />
							{/each}
						</Select.Content>
					</Select.Root>
				</div>

				<div class="space-y-1.5">
					<Label for="rt-time">{m.preferred_time()}</Label>
					<Input id="rt-time" name="preferredTime" type="time" bind:value={preferredTime} />
				</div>
			</div>

			<div class="space-y-1.5">
				<Label for="rt-desc">{m.common_description()} ({m.common_optional()})</Label>
				<Textarea
					id="rt-desc"
					name="description"
					rows={2}
					maxlength={500}
					bind:value={description}
				/>
			</div>

			<div class="space-y-2 rounded-xl border p-3">
				<Label>{m.routines_recurrence()}</Label>
				<div class="grid grid-cols-2 gap-2">
					<Button
						type="button"
						variant={recurrenceType === 'DAYS_INTERVAL' ? 'default' : 'outline'}
						size="sm"
						onclick={() => (recurrenceType = 'DAYS_INTERVAL')}
					>
						{m.routines_recurrence_interval()}
					</Button>
					<Button
						type="button"
						variant={recurrenceType === 'WEEKLY_DAYS' ? 'default' : 'outline'}
						size="sm"
						onclick={() => (recurrenceType = 'WEEKLY_DAYS')}
					>
						{m.routines_recurrence_weekly()}
					</Button>
				</div>

				{#if recurrenceType === 'DAYS_INTERVAL'}
					<div class="space-y-1 pt-1">
						<Label for="rt-freq" class="text-sm text-muted-foreground">
							{m.routines_frequency_days()}
						</Label>
						<Input
							id="rt-freq"
							name="frequencyDays"
							type="number"
							min={1}
							max={365}
							required
							bind:value={frequencyDays}
						/>
					</div>
				{:else}
					<div class="space-y-1.5 pt-1">
						<Label class="text-sm text-muted-foreground">{m.routines_weekdays()}</Label>
						<div class="flex flex-wrap gap-1.5">
							{#each WEEKDAYS as day (day.id)}
								{@const active = selectedWeekdays.includes(day.id)}
								<Button
									type="button"
									size="sm"
									variant={active ? 'default' : 'outline'}
									onclick={() => toggleWeekday(day.id)}
								>
									{day.label}
								</Button>
							{/each}
						</div>
					</div>
				{/if}
			</div>

			<div class="space-y-2 rounded-xl border p-3">
				<Label>{m.routines_checklist()}</Label>
				{#if checklistItems.length > 0}
					<div class="space-y-1.5">
						{#each checklistItems as item, idx (idx)}
							<div class="flex items-center gap-1.5">
								<Input
									value={item}
									oninput={(e) => {
										const copy = [...checklistItems];
										copy[idx] = e.currentTarget.value;
										checklistItems = copy;
									}}
								/>
								<Button
									type="button"
									variant="ghost"
									size="icon-sm"
									disabled={idx === 0}
									onclick={() => moveStep(idx, -1)}
								>
									<ArrowUp class="size-3.5" />
								</Button>
								<Button
									type="button"
									variant="ghost"
									size="icon-sm"
									disabled={idx === checklistItems.length - 1}
									onclick={() => moveStep(idx, 1)}
								>
									<ArrowDown class="size-3.5" />
								</Button>
								<Button
									type="button"
									variant="ghost"
									size="icon-sm"
									class="text-muted-foreground hover:text-destructive"
									onclick={() => removeStep(idx)}
								>
									<Trash2 class="size-3.5" />
								</Button>
							</div>
						{/each}
					</div>
				{/if}

				<div class="flex items-center gap-1.5 pt-1">
					<Input
						bind:value={newStepText}
						placeholder={m.routines_checklist_placeholder()}
						onkeydown={(e) => {
							if (e.key === 'Enter') {
								e.preventDefault();
								addChecklistStep();
							}
						}}
					/>
					<Button type="button" variant="outline" size="sm" onclick={addChecklistStep}>
						<Plus class="size-3.5" />
						{m.routines_checklist_add()}
					</Button>
				</div>
			</div>

			<div class="space-y-1.5">
				<Label for="rt-act">{m.routines_linked_activity()} ({m.common_optional()})</Label>
				<input
					type="hidden"
					name="activityId"
					value={activityId === '__none__' ? '' : activityId}
				/>
				<Select.Root type="single" bind:value={activityId}>
					<Select.Trigger id="rt-act" class="w-full">
						<span data-slot="select-value">{selectedActivityLabel}</span>
					</Select.Trigger>
					<Select.Content>
						<Select.Item value="__none__" label={m.common_none()} />
						{#each activities as act (act.id)}
							<Select.Item value={act.id} label={act.name} />
						{/each}
					</Select.Content>
				</Select.Root>
			</div>

			<Dialog.Footer class="pt-2">
				<Button type="button" variant="ghost" onclick={onClose}>{m.common_cancel()}</Button>
				<Button type="submit" disabled={submitting}>
					{editing ? m.common_save() : m.common_create()}
				</Button>
			</Dialog.Footer>
		</form>
	</Dialog.Content>
</Dialog.Root>
