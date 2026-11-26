<script lang="ts">
	import { enhance } from '$app/forms';
	import Plus from '@lucide/svelte/icons/plus';
	import Pencil from '@lucide/svelte/icons/pencil';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import Tags from '@lucide/svelte/icons/tags';
	import { toast } from 'svelte-sonner';
	import * as Card from '#lib/components/ui/card/index.js';
	import * as Table from '#lib/components/ui/table/index.js';
	import * as AlertDialog from '#lib/components/ui/alert-dialog/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import CategoryFormDialog from '#lib/components/categories/CategoryFormDialog.svelte';
	import { getCategoryColor } from '#lib/utils/colors.js';
	import * as m from '#lib/paraglide/messages.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let dialogOpen = $state(false);
	let editing = $state<{ id: string; name: string; color: string } | null>(null);
	let deletingId = $state<string | null>(null);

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

<div class="space-y-6">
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

	<Card.Root>
		{#if data.categories.length === 0}
			<Card.Content class="flex flex-col items-center justify-center gap-3 py-14 text-center">
				<div class="flex size-10 items-center justify-center rounded-lg bg-muted">
					<Tags class="size-5 text-muted-foreground" />
				</div>
				<p class="text-sm text-muted-foreground">{m.categories_empty()}</p>
				<Button size="sm" variant="outline" onclick={openCreate}>
					<Plus class="size-4" />
					{m.categories_new()}
				</Button>
			</Card.Content>
		{:else}
			<Card.Content>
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
			</Card.Content>
		{/if}
	</Card.Root>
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
						if (result.type === 'success') toast.success('Category deleted');
						await update();
					};
				}}
			>
				<input type="hidden" name="id" value={deletingId ?? ''} />
				<AlertDialog.Action type="submit" class="bg-destructive text-white hover:bg-destructive/90">
					{m.common_delete()}
				</AlertDialog.Action>
			</form>
		</AlertDialog.Footer>
	</AlertDialog.Content>
</AlertDialog.Root>
