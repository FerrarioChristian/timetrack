<script lang="ts">
	import { enhance } from '$app/forms';
	import Plus from '@lucide/svelte/icons/plus';
	import Pencil from '@lucide/svelte/icons/pencil';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import { toast } from 'svelte-sonner';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import * as Select from '#lib/components/ui/select/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { getCategoryColor } from '#lib/utils/colors.js';
	import { getTimeSlotMeta } from '#lib/utils/focus.js';
	import type { RoutineGroupView } from '#lib/server/services/routine-group.service.js';
	import * as m from '#lib/paraglide/messages.js';

	interface Props {
		open: boolean;
		groups: RoutineGroupView[];
		onCreateGroup: () => void;
		onEditGroup: (group: RoutineGroupView) => void;
	}

	let { open = $bindable(), groups, onCreateGroup, onEditGroup }: Props = $props();

	let deletingGroup = $state<RoutineGroupView | null>(null);
	let reassignTargetId = $state<string>('__delete_all__');

	let otherGroups = $derived(deletingGroup ? groups.filter((g) => g.id !== deletingGroup!.id) : []);

	let reassignTargetLabel = $derived(
		reassignTargetId === '__delete_all__'
			? 'Delete routines in this group'
			: (otherGroups.find((g) => g.id === reassignTargetId)?.name ?? 'Move to group')
	);

	function startDelete(group: RoutineGroupView) {
		deletingGroup = group;
		const firstOther = groups.find((g) => g.id !== group.id);
		reassignTargetId = group.routineCount > 0 && firstOther ? firstOther.id : '__delete_all__';
	}
</script>

<Dialog.Root bind:open>
	<Dialog.Content class="max-h-[85vh] overflow-y-auto sm:max-w-lg">
		<Dialog.Header>
			<div class="flex items-center justify-between gap-2 pr-6">
				<Dialog.Title>{m.routines_manage_groups()}</Dialog.Title>
				<Button size="sm" onclick={onCreateGroup}>
					<Plus class="size-4" />
					{m.routines_group_new()}
				</Button>
			</div>
			<Dialog.Description>
				Rename groups, link them to categories, or reassign routines cleanly.
			</Dialog.Description>
		</Dialog.Header>

		{#if deletingGroup}
			<form
				method="POST"
				action="?/deleteGroup"
				use:enhance={() => {
					return async ({ result, update }) => {
						if (result.type === 'success') {
							toast.success(`Deleted group "${deletingGroup?.name}"`);
							deletingGroup = null;
						} else if (result.type === 'failure') {
							toast.error(String(result.data?.error ?? 'Could not delete group'));
						}
						await update();
					};
				}}
				class="space-y-4 rounded-xl border p-4"
			>
				<input type="hidden" name="id" value={deletingGroup.id} />
				<input
					type="hidden"
					name="reassignToGroupId"
					value={reassignTargetId === '__delete_all__' ? '' : reassignTargetId}
				/>

				<div class="space-y-1">
					<p class="text-sm font-medium">Delete "{deletingGroup.name}"?</p>
					{#if deletingGroup.routineCount > 0}
						<p class="text-sm text-muted-foreground">
							This group contains {deletingGroup.routineCount} routine{deletingGroup.routineCount ===
							1
								? ''
								: 's'}. Choose whether to move them to another group or delete them.
						</p>
					{:else}
						<p class="text-sm text-muted-foreground">This group has no routines.</p>
					{/if}
				</div>

				{#if deletingGroup.routineCount > 0 && otherGroups.length > 0}
					<Select.Root type="single" bind:value={reassignTargetId}>
						<Select.Trigger class="w-full">
							<span data-slot="select-value">{reassignTargetLabel}</span>
						</Select.Trigger>
						<Select.Content>
							{#each otherGroups as g (g.id)}
								<Select.Item value={g.id} label={`Move routines to "${g.name}"`} />
							{/each}
							<Select.Item value="__delete_all__" label="Delete routines in this group" />
						</Select.Content>
					</Select.Root>
				{/if}

				<div class="flex justify-end gap-2">
					<Button type="button" variant="ghost" size="sm" onclick={() => (deletingGroup = null)}>
						{m.common_cancel()}
					</Button>
					<Button type="submit" variant="destructive" size="sm">
						{m.common_delete()}
					</Button>
				</div>
			</form>
		{:else if groups.length === 0}
			<p class="py-8 text-center text-sm text-muted-foreground">No routine groups yet.</p>
		{:else}
			<div class="divide-y">
				{#each groups as group (group.id)}
					{@const color = getCategoryColor(group.categoryColor)}
					<div class="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-1">
						<div class="min-w-0 flex-1 space-y-1">
							<div class="flex flex-wrap items-center gap-2">
								<span class="truncate text-sm font-medium">{group.name}</span>
								<Badge variant="secondary" class="font-mono tabular-nums">
									{group.routineCount}
								</Badge>
								{#if group.categoryName}
									<Badge variant="outline" class="gap-1.5 font-normal {color.badgeClass}">
										<span class="size-1.5 rounded-full {color.dotClass}"></span>
										{group.categoryName}
									</Badge>
								{/if}
								{#if group.defaultTimeSlot !== 'FLEXIBLE'}
									<Badge variant="outline" class="font-normal text-muted-foreground">
										{getTimeSlotMeta(group.defaultTimeSlot).label}
									</Badge>
								{/if}
							</div>
							{#if group.description}
								<p class="truncate text-xs text-muted-foreground">{group.description}</p>
							{/if}
						</div>

						<div class="flex shrink-0 items-center gap-1">
							<Button
								variant="ghost"
								size="icon-sm"
								onclick={() => onEditGroup(group)}
								aria-label={m.common_edit()}
							>
								<Pencil class="size-4" />
							</Button>
							<Button
								variant="ghost"
								size="icon-sm"
								class="text-muted-foreground hover:text-destructive"
								onclick={() => startDelete(group)}
								aria-label={m.common_delete()}
							>
								<Trash2 class="size-4" />
							</Button>
						</div>
					</div>
				{/each}
			</div>
		{/if}
	</Dialog.Content>
</Dialog.Root>
