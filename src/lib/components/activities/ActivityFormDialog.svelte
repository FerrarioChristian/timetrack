<script lang="ts">
	import { enhance } from '$app/forms';
	import { toast } from 'svelte-sonner';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import * as Select from '#lib/components/ui/select/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import * as m from '#lib/paraglide/messages.js';

	interface Props {
		open: boolean;
		categories: Array<{ id: string; name: string; color: string }>;
		editing?: {
			id: string;
			name: string;
			description: string | null;
			categoryId: string | null;
		} | null;
		onClose: () => void;
	}

	let { open = $bindable(), categories, editing = null, onClose }: Props = $props();

	let name = $state('');
	let description = $state('');
	let categoryId = $state('__none__');
	let newCategoryName = $state('');
	let submitting = $state(false);

	let selectedCategoryLabel = $derived(
		categoryId === '__none__'
			? m.common_uncategorized()
			: (categories.find((c) => c.id === categoryId)?.name ?? m.common_uncategorized())
	);

	$effect(() => {
		if (open) {
			name = editing?.name ?? '';
			description = editing?.description ?? '';
			categoryId = editing?.categoryId || '__none__';
			newCategoryName = '';
		}
	});
</script>

<Dialog.Root bind:open>
	<Dialog.Content class="sm:max-w-md">
		<Dialog.Header>
			<Dialog.Title>
				{editing ? m.activities_edit() : m.activities_new()}
			</Dialog.Title>
		</Dialog.Header>

		<form
			method="POST"
			action={editing ? '?/update' : '?/create'}
			use:enhance={() => {
				submitting = true;
				return async ({ result, update }) => {
					submitting = false;
					if (result.type === 'success') {
						toast.success(editing ? 'Activity updated' : 'Activity created');
						onClose();
					} else if (result.type === 'failure') {
						toast.error(String(result.data?.error ?? 'Could not save activity'));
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
				<Label for="act-name">{m.common_name()}</Label>
				<Input
					id="act-name"
					name="name"
					required
					maxlength={100}
					bind:value={name}
					placeholder="Full-Stack Architecture"
				/>
			</div>

			<div class="space-y-1.5">
				<Label for="act-desc">{m.common_description()}</Label>
				<Textarea
					id="act-desc"
					name="description"
					rows={2}
					maxlength={500}
					bind:value={description}
					placeholder="Short context or scope..."
				/>
			</div>

			<div class="space-y-1.5">
				<Label for="act-cat">{m.activities_category()}</Label>
				<input
					type="hidden"
					name="categoryId"
					value={categoryId === '__none__' ? '' : categoryId}
				/>
				<Select.Root type="single" bind:value={categoryId}>
					<Select.Trigger id="act-cat" class="w-full">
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
				<Label for="act-new-cat" class="text-sm text-muted-foreground">
					Or create a new category ({m.common_optional()})
				</Label>
				<Input
					id="act-new-cat"
					name="newCategoryName"
					maxlength={60}
					bind:value={newCategoryName}
					placeholder="e.g. Side Projects"
				/>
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
