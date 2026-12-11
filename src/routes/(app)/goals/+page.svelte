<script lang="ts">
	import { enhance } from '$app/forms';
	import Plus from '@lucide/svelte/icons/plus';
	import Target from '@lucide/svelte/icons/target';
	import { toast } from 'svelte-sonner';
	import * as Card from '#lib/components/ui/card/index.js';
	import * as AlertDialog from '#lib/components/ui/alert-dialog/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import GoalCard from '#lib/components/goals/GoalCard.svelte';
	import GoalFormDialog from '#lib/components/goals/GoalFormDialog.svelte';
	import ShortcutHint from '#lib/components/shared/ShortcutHint.svelte';
	import { useShortcuts } from '#lib/stores/commands.svelte.js';
	import { createListNavigation } from '#lib/stores/list-navigation.svelte.js';
	import type { GoalProgressView } from '#lib/server/services/goal.service.js';
	import * as m from '#lib/paraglide/messages.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let dialogOpen = $state(false);
	let editing = $state<GoalProgressView | null>(null);
	let deleting = $state<GoalProgressView | null>(null);

	const goalNav = createListNavigation({
		getItems: () => data.goals,
		getId: (g) => g.id,
		onOpen: (g) => {
			editing = g;
			dialogOpen = true;
		}
	});

	useShortcuts({
		'page.create': {
			run: () => {
				editing = null;
				dialogOpen = true;
			},
			label: () => m.goals_new()
		},
		'workspace.edit': {
			run: () => {
				if (goalNav.selectedItem) {
					editing = goalNav.selectedItem;
					dialogOpen = true;
				}
			},
			when: () => goalNav.selectedItem !== null
		}
	});
</script>

<svelte:head>
	<title>{m.goals_title()} · {m.app_name()}</title>
</svelte:head>

<div class="space-y-6">
	<div class="flex flex-wrap items-center justify-between gap-3">
		<div>
			<h1 class="text-2xl font-semibold tracking-tight">{m.goals_title()}</h1>
			<p class="text-sm text-muted-foreground">{m.goals_subtitle()}</p>
		</div>
		<Button
			onclick={() => {
				editing = null;
				dialogOpen = true;
			}}
		>
			<Plus class="size-4" />
			{m.goals_new()}
			<ShortcutHint
				id="page.create"
				variant="kbd"
				class="ml-0.5 [&>kbd>kbd]:bg-primary-foreground/15 [&>kbd>kbd]:text-primary-foreground"
			/>
		</Button>
	</div>

	{#if data.goals.length === 0}
		<Card.Root class="border-dashed">
			<Card.Content class="flex flex-col items-center justify-center gap-3 py-14 text-center">
				<div class="flex size-10 items-center justify-center rounded-lg bg-muted">
					<Target class="size-5 text-muted-foreground" />
				</div>
				<div class="space-y-1">
					<p class="text-sm font-medium">{m.goals_empty_title()}</p>
					<p class="text-sm text-muted-foreground">{m.goals_empty_desc()}</p>
				</div>
				<Button
					size="sm"
					variant="outline"
					onclick={() => {
						editing = null;
						dialogOpen = true;
					}}
				>
					<Plus class="size-4" />
					{m.goals_new()}
				</Button>
			</Card.Content>
		</Card.Root>
	{:else}
		<div class="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
			{#each data.goals as goal (goal.id)}
				<GoalCard
					{goal}
					selected={goalNav.isSelected(goal.id)}
					onSelect={() => goalNav.select(goal.id)}
					onEdit={(g) => {
						editing = g;
						dialogOpen = true;
					}}
					onDelete={(g) => (deleting = g)}
				/>
			{/each}
		</div>
	{/if}
</div>

<GoalFormDialog
	bind:open={dialogOpen}
	categories={data.categories}
	activities={data.activities}
	{editing}
	onClose={() => {
		dialogOpen = false;
		editing = null;
	}}
/>

<AlertDialog.Root
	open={deleting !== null}
	onOpenChange={(v) => {
		if (!v) deleting = null;
	}}
>
	<AlertDialog.Content>
		<AlertDialog.Header>
			<AlertDialog.Title>{m.goals_delete_confirm_title()}</AlertDialog.Title>
			<AlertDialog.Description>{m.goals_delete_confirm_desc()}</AlertDialog.Description>
		</AlertDialog.Header>
		<AlertDialog.Footer>
			<AlertDialog.Cancel>{m.common_cancel()}</AlertDialog.Cancel>
			<form
				method="POST"
				action="?/delete"
				use:enhance={() => {
					return async ({ result, update }) => {
						deleting = null;
						if (result.type === 'success') toast.success(m.goals_deleted_toast());
						await update();
					};
				}}
			>
				<input type="hidden" name="id" value={deleting?.id ?? ''} />
				<AlertDialog.Action type="submit" variant="destructive">
					{m.common_delete()}
				</AlertDialog.Action>
			</form>
		</AlertDialog.Footer>
	</AlertDialog.Content>
</AlertDialog.Root>
