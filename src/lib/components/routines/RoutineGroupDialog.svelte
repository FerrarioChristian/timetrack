<script lang="ts">
	import { enhance } from '$app/forms';
	import { toast } from 'svelte-sonner';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import * as Select from '#lib/components/ui/select/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import { TIME_SLOTS, TIME_SLOT_META, type TimeSlot } from '#lib/utils/focus.js';
	import type { RoutineGroupView } from '#lib/server/services/routine-group.service.js';
	import * as m from '#lib/paraglide/messages.js';

	interface Props {
		open: boolean;
		categories: Array<{ id: string; name: string; color: string }>;
		editing?: RoutineGroupView | null;
		onClose: () => void;
	}

	let { open = $bindable(), categories, editing = null, onClose }: Props = $props();

	let name = $state('');
	let description = $state('');
	let categoryId = $state('__none__');
	let defaultTimeSlot = $state<TimeSlot>('FLEXIBLE');
	let submitting = $state(false);

	let selectedCategoryLabel = $derived(
		categoryId === '__none__'
			? m.common_uncategorized()
			: (categories.find((c) => c.id === categoryId)?.name ?? m.common_uncategorized())
	);

	let selectedTimeSlotLabel = $derived(TIME_SLOT_META[defaultTimeSlot].label);

	$effect(() => {
		if (open) {
			if (editing) {
				name = editing.name;
				description = editing.description ?? '';
				categoryId = editing.categoryId || '__none__';
				defaultTimeSlot = editing.defaultTimeSlot;
			} else {
				name = '';
				description = '';
				categoryId = '__none__';
				defaultTimeSlot = 'FLEXIBLE';
			}
		}
	});
</script>

<Dialog.Root bind:open>
	<Dialog.Content class="sm:max-w-md">
		<Dialog.Header>
			<Dialog.Title>
				{editing ? m.routines_group_edit() : m.routines_group_new()}
			</Dialog.Title>
		</Dialog.Header>

		<form
			method="POST"
			action={editing ? '?/updateGroup' : '?/createGroup'}
			use:enhance={() => {
				submitting = true;
				return async ({ result, update }) => {
					submitting = false;
					if (result.type === 'success') {
						toast.success(editing ? 'Routine group updated' : 'Routine group created');
						onClose();
					} else if (result.type === 'failure') {
						toast.error(String(result.data?.error ?? 'Could not save routine group'));
					}
					await update();
				};
			}}
			class="space-y-4 pt-2"
		>
			{#if editing}
				<input type="hidden" name="id" value={editing.id} />
			{/if}

			<div class="space-y-1.5">
				<Label for="rg-name">{m.common_name()}</Label>
				<Input
					id="rg-name"
					name="name"
					required
					maxlength={80}
					bind:value={name}
					placeholder="House — Bathroom"
				/>
			</div>

			<div class="space-y-1.5">
				<Label for="rg-desc">{m.common_description()} ({m.common_optional()})</Label>
				<Textarea
					id="rg-desc"
					name="description"
					rows={2}
					maxlength={300}
					bind:value={description}
					placeholder="What belongs in this routine group..."
				/>
			</div>

			<div class="grid grid-cols-2 gap-3">
				<div class="space-y-1.5">
					<Label for="rg-cat">{m.activities_category()}</Label>
					<input
						type="hidden"
						name="categoryId"
						value={categoryId === '__none__' ? '' : categoryId}
					/>
					<Select.Root type="single" bind:value={categoryId}>
						<Select.Trigger id="rg-cat" class="w-full">
							<span data-slot="select-value">{selectedCategoryLabel}</span>
						</Select.Trigger>
						<Select.Content>
							<Select.Item value="__none__" label={m.common_uncategorized()} />
							{#each categories as cat (cat.id)}
								<Select.Item value={cat.id} label={cat.name} />
							{/each}
						</Select.Content>
					</Select.Root>
				</div>

				<div class="space-y-1.5">
					<Label for="rg-slot">{m.time_slot()}</Label>
					<input type="hidden" name="defaultTimeSlot" value={defaultTimeSlot} />
					<Select.Root type="single" bind:value={defaultTimeSlot}>
						<Select.Trigger id="rg-slot" class="w-full">
							<span data-slot="select-value">{selectedTimeSlotLabel}</span>
						</Select.Trigger>
						<Select.Content>
							{#each TIME_SLOTS as slot (slot)}
								<Select.Item value={slot} label={TIME_SLOT_META[slot].label} />
							{/each}
						</Select.Content>
					</Select.Root>
				</div>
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
