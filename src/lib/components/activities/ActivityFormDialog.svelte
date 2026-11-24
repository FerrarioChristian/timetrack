<script lang="ts">
	import { enhance } from '$app/forms';
	import { toast } from 'svelte-sonner';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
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
	let categoryId = $state('');
	let newCategoryName = $state('');
	let submitting = $state(false);

	$effect(() => {
		if (open) {
			name = editing?.name ?? '';
			description = editing?.description ?? '';
			categoryId = editing?.categoryId ?? '';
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
				<select
					id="act-cat"
					name="categoryId"
					bind:value={categoryId}
					class="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"
				>
					<option value="">{m.common_uncategorized()}</option>
					{#each categories as cat (cat.id)}
						<option value={cat.id}>{cat.name}</option>
					{/each}
				</select>
			</div>

			<div class="space-y-1.5">
				<Label for="act-new-cat" class="text-xs text-muted-foreground">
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
