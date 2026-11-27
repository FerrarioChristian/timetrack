<script lang="ts">
	import { enhance } from '$app/forms';
	import Plus from '@lucide/svelte/icons/plus';
	import Pencil from '@lucide/svelte/icons/pencil';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import Tags from '@lucide/svelte/icons/tags';
	import Hash from '@lucide/svelte/icons/hash';
	import { toast } from 'svelte-sonner';
	import * as Table from '#lib/components/ui/table/index.js';
	import * as AlertDialog from '#lib/components/ui/alert-dialog/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Separator } from '#lib/components/ui/separator/index.js';
	import CategoryFormDialog from '#lib/components/categories/CategoryFormDialog.svelte';
	import { CATEGORY_COLORS, getCategoryColor } from '#lib/utils/colors.js';
	import * as m from '#lib/paraglide/messages.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let dialogOpen = $state(false);
	let editing = $state<{ id: string; name: string; color: string } | null>(null);
	let deletingId = $state<string | null>(null);

	let newTagName = $state('');
	let newTagColor = $state('blue');
	let addingTag = $state(false);
	let deletingTagId = $state<string | null>(null);

	function openCreate() {
		editing = null;
		dialogOpen = true;
	}

	function openEdit(cat: { id: string; name: string; color: string }) {
		editing = cat;
		dialogOpen = true;
	}
</script>

<svelte:head>
	<title>{m.categories_title()} · {m.app_name()}</title>
</svelte:head>

<div class="space-y-8">
	<section class="space-y-4">
		<div class="flex flex-wrap items-center justify-between gap-3">
			<div>
				<h1 class="text-2xl font-semibold tracking-tight">{m.categories_title()}</h1>
				<p class="text-sm text-muted-foreground">{m.categories_subtitle()}</p>
			</div>
			<Button onclick={openCreate}>
				<Plus class="size-4" />
				{m.categories_new()}
			</Button>
		</div>

		<div class="overflow-hidden rounded-2xl border">
			{#if data.categories.length === 0}
				<div class="flex flex-col items-center justify-center gap-3 py-14 text-center">
					<div class="flex size-10 items-center justify-center rounded-lg bg-muted">
						<Tags class="size-5 text-muted-foreground" />
					</div>
					<p class="text-sm text-muted-foreground">{m.categories_empty()}</p>
					<Button size="sm" variant="outline" onclick={openCreate}>
						<Plus class="size-4" />
						{m.categories_new()}
					</Button>
				</div>
			{:else}
				<Table.Root>
					<Table.Header>
						<Table.Row>
							<Table.Head>{m.common_name()}</Table.Head>
							<Table.Head>{m.categories_color()}</Table.Head>
							<Table.Head class="text-right">{m.categories_activity_count()}</Table.Head>
							<Table.Head class="w-28 text-right">{m.common_actions()}</Table.Head>
						</Table.Row>
					</Table.Header>
					<Table.Body>
						{#each data.categories as cat (cat.id)}
							{@const token = getCategoryColor(cat.color)}
							<Table.Row>
								<Table.Cell class="font-medium">
									<div class="flex items-center gap-2.5">
										<span class="size-2.5 shrink-0 rounded-full {token.dotClass}"></span>
										<span>{cat.name}</span>
									</div>
								</Table.Cell>
								<Table.Cell>
									<Badge variant="outline" class="font-normal {token.badgeClass}">
										{token.label}
									</Badge>
								</Table.Cell>
								<Table.Cell class="text-right font-mono text-sm text-muted-foreground tabular-nums">
									{cat.activityCount}
								</Table.Cell>
								<Table.Cell class="text-right">
									<div class="flex items-center justify-end gap-1">
										<Button
											variant="ghost"
											size="icon-sm"
											onclick={() => openEdit(cat)}
											aria-label={m.common_edit()}
										>
											<Pencil class="size-4" />
										</Button>
										<Button
											variant="ghost"
											size="icon-sm"
											class="text-muted-foreground hover:text-destructive"
											onclick={() => (deletingId = cat.id)}
											aria-label={m.common_delete()}
										>
											<Trash2 class="size-4" />
										</Button>
									</div>
								</Table.Cell>
							</Table.Row>
						{/each}
					</Table.Body>
				</Table.Root>
			{/if}
		</div>
	</section>

	<Separator />

	<section class="space-y-4">
		<div>
			<h2 class="text-lg font-semibold tracking-tight">Context Tags</h2>
			<p class="text-sm text-muted-foreground">
				Tag activities and routines by context or location (e.g. #train, #outside, #studio, #phone)
				to filter what you can do anywhere.
			</p>
		</div>

		<form
			method="POST"
			action="?/createTag"
			use:enhance={() => {
				addingTag = true;
				return async ({ result, update }) => {
					addingTag = false;
					if (result.type === 'success') {
						newTagName = '';
						toast('Tag created');
					} else if (result.type === 'failure') {
						toast.error(String(result.data?.error ?? 'Could not create tag'));
					}
					await update();
				};
			}}
			class="flex flex-wrap items-center gap-2.5"
		>
			<input type="hidden" name="color" value={newTagColor} />
			<div class="relative w-full max-w-xs">
				<Hash
					class="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
				/>
				<Input
					name="name"
					required
					maxlength={40}
					bind:value={newTagName}
					placeholder="e.g. train, outside, studio..."
					class="pl-8"
				/>
			</div>
			<div class="flex items-center gap-1.5">
				{#each CATEGORY_COLORS as colorKey (colorKey)}
					{@const col = getCategoryColor(colorKey)}
					<button
						type="button"
						onclick={() => (newTagColor = colorKey)}
						class="flex size-6 items-center justify-center rounded-full border transition-transform {newTagColor ===
						colorKey
							? 'scale-110 border-foreground ring-2 ring-ring/40'
							: 'border-transparent hover:scale-105'}"
						title={col.label}
						aria-label={col.label}
					>
						<span class="size-3.5 rounded-full {col.dotClass}"></span>
					</button>
				{/each}
			</div>
			<Button type="submit" size="sm" disabled={addingTag}>
				<Plus class="size-4" />
				Add Tag
			</Button>
		</form>

		{#if data.tags.length === 0}
			<p class="py-6 text-sm text-muted-foreground">
				No tags yet. Create one above, or type a new tag directly while creating an activity or
				routine.
			</p>
		{:else}
			<div class="overflow-hidden rounded-2xl border">
				<Table.Root>
					<Table.Header>
						<Table.Row>
							<Table.Head>Tag</Table.Head>
							<Table.Head class="text-right">Activities</Table.Head>
							<Table.Head class="text-right">Routines</Table.Head>
							<Table.Head class="w-20 text-right">{m.common_actions()}</Table.Head>
						</Table.Row>
					</Table.Header>
					<Table.Body>
						{#each data.tags as tag (tag.id)}
							{@const token = getCategoryColor(tag.color)}
							<Table.Row>
								<Table.Cell>
									<Badge variant="outline" class="gap-1 font-normal {token.badgeClass}">
										<Hash class="size-3 opacity-70" />
										{tag.name}
									</Badge>
								</Table.Cell>
								<Table.Cell class="text-right font-mono text-sm text-muted-foreground tabular-nums">
									{tag.activityCount}
								</Table.Cell>
								<Table.Cell class="text-right font-mono text-sm text-muted-foreground tabular-nums">
									{tag.routineCount}
								</Table.Cell>
								<Table.Cell class="text-right">
									<Button
										variant="ghost"
										size="icon-sm"
										class="text-muted-foreground hover:text-destructive"
										onclick={() => (deletingTagId = tag.id)}
										aria-label={m.common_delete()}
									>
										<Trash2 class="size-4" />
									</Button>
								</Table.Cell>
							</Table.Row>
						{/each}
					</Table.Body>
				</Table.Root>
			</div>
		{/if}
	</section>
</div>

<CategoryFormDialog
	bind:open={dialogOpen}
	{editing}
	onClose={() => {
		dialogOpen = false;
		editing = null;
	}}
/>

<AlertDialog.Root
	open={deletingId !== null}
	onOpenChange={(v) => {
		if (!v) deletingId = null;
	}}
>
	<AlertDialog.Content>
		<AlertDialog.Header>
			<AlertDialog.Title>{m.categories_delete_confirm_title()}</AlertDialog.Title>
			<AlertDialog.Description>{m.categories_delete_confirm_desc()}</AlertDialog.Description>
		</AlertDialog.Header>
		<AlertDialog.Footer>
			<AlertDialog.Cancel>{m.common_cancel()}</AlertDialog.Cancel>
			<form
				method="POST"
				action="?/delete"
				use:enhance={() => {
					return async ({ result, update }) => {
						deletingId = null;
						if (result.type === 'success') toast('Category deleted');
						await update();
					};
				}}
			>
				<input type="hidden" name="id" value={deletingId ?? ''} />
				<AlertDialog.Action type="submit" variant="destructive">
					{m.common_delete()}
				</AlertDialog.Action>
			</form>
		</AlertDialog.Footer>
	</AlertDialog.Content>
</AlertDialog.Root>

<AlertDialog.Root
	open={deletingTagId !== null}
	onOpenChange={(v) => {
		if (!v) deletingTagId = null;
	}}
>
	<AlertDialog.Content>
		<AlertDialog.Header>
			<AlertDialog.Title>Delete tag?</AlertDialog.Title>
			<AlertDialog.Description>
				This tag will be removed from all activities and routines. Your activities and routines will
				not be deleted.
			</AlertDialog.Description>
		</AlertDialog.Header>
		<AlertDialog.Footer>
			<AlertDialog.Cancel>{m.common_cancel()}</AlertDialog.Cancel>
			<form
				method="POST"
				action="?/deleteTag"
				use:enhance={() => {
					return async ({ result, update }) => {
						deletingTagId = null;
						if (result.type === 'success') toast('Tag deleted');
						await update();
					};
				}}
			>
				<input type="hidden" name="id" value={deletingTagId ?? ''} />
				<AlertDialog.Action type="submit" variant="destructive">
					{m.common_delete()}
				</AlertDialog.Action>
			</form>
		</AlertDialog.Footer>
	</AlertDialog.Content>
</AlertDialog.Root>
