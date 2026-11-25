<script lang="ts">
	import { enhance } from '$app/forms';
	import Plus from '@lucide/svelte/icons/plus';
	import Search from '@lucide/svelte/icons/search';
	import ListChecks from '@lucide/svelte/icons/list-checks';
	import { toast } from 'svelte-sonner';
	import * as Card from '#lib/components/ui/card/index.js';
	import * as AlertDialog from '#lib/components/ui/alert-dialog/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Switch } from '#lib/components/ui/switch/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import ActivityCard from '#lib/components/activities/ActivityCard.svelte';
	import ActivityFormDialog from '#lib/components/activities/ActivityFormDialog.svelte';
	import { getCategoryColor } from '#lib/utils/colors.js';
	import type { ActivitySummaryItem } from '#lib/server/services/activity.service.js';
	import * as m from '#lib/paraglide/messages.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let search = $state('');
	let selectedCategory = $state<string>('all');
	let showArchived = $state(false);
	let dialogOpen = $state(false);
	let editing = $state<ActivitySummaryItem | null>(null);
	let deleting = $state<ActivitySummaryItem | null>(null);
	let nowMs = $state(Date.now());

	let hasActiveSession = $derived(data.activities.some((a) => a.activeSessionStartAt !== null));

	$effect(() => {
		if (!hasActiveSession) return;
		nowMs = Date.now();
		const id = setInterval(() => {
			nowMs = Date.now();
		}, 1000);
		return () => clearInterval(id);
	});

	let filteredActivities = $derived.by(() => {
		const q = search.trim().toLowerCase();
		return data.activities.filter((a) => {
			if (!showArchived && a.archivedAt !== null) return false;
			if (selectedCategory !== 'all') {
				if (selectedCategory === 'uncategorized' && a.categoryId !== null) return false;
				if (selectedCategory !== 'uncategorized' && a.categoryId !== selectedCategory) return false;
			}
			if (q) {
				const haystack = `${a.name} ${a.description ?? ''} ${a.categoryName ?? ''}`.toLowerCase();
				if (!haystack.includes(q)) return false;
			}
			return true;
		});
	});
</script>

<svelte:head>
	<title>{m.activities_title()} · {m.app_name()}</title>
</svelte:head>

<div class="space-y-6">
	<div class="flex flex-wrap items-center justify-between gap-3">
		<div>
			<h1 class="text-2xl font-semibold tracking-tight">{m.activities_title()}</h1>
			<p class="text-sm text-muted-foreground">{m.activities_subtitle()}</p>
		</div>
		<Button
			size="sm"
			onclick={() => {
				editing = null;
				dialogOpen = true;
			}}
		>
			<Plus class="size-4" />
			{m.activities_new()}
		</Button>
	</div>

	<div class="flex flex-wrap items-center justify-between gap-3">
		<div class="relative w-full max-w-xs">
			<Search
				class="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
			/>
			<Input bind:value={search} placeholder={m.common_search()} class="h-8 pl-8 text-sm" />
		</div>

		<div class="flex items-center gap-2">
			<Switch id="show-archived" bind:checked={showArchived} />
			<Label for="show-archived" class="text-xs text-muted-foreground">
				{m.common_show_archived()}
			</Label>
		</div>
	</div>

	{#if data.categories.length > 0}
		<div class="flex flex-wrap items-center gap-1.5">
			<Button
				size="xs"
				variant={selectedCategory === 'all' ? 'default' : 'outline'}
				onclick={() => (selectedCategory = 'all')}
			>
				{m.common_all()}
			</Button>
			{#each data.categories as cat (cat.id)}
				{@const token = getCategoryColor(cat.color)}
				<Button
					size="xs"
					variant={selectedCategory === cat.id ? 'default' : 'outline'}
					onclick={() => (selectedCategory = cat.id)}
					class="gap-1.5"
				>
					<span class="size-2 rounded-full {token.dotClass}"></span>
					{cat.name}
				</Button>
			{/each}
		</div>
	{/if}

	{#if filteredActivities.length === 0}
		<Card.Root class="border-dashed shadow-none">
			<Card.Content class="flex flex-col items-center justify-center gap-3 py-14 text-center">
				<div class="flex size-10 items-center justify-center rounded-lg bg-muted">
					<ListChecks class="size-5 text-muted-foreground" />
				</div>
				<div class="space-y-1">
					<p class="text-sm font-medium">{m.activities_empty_title()}</p>
					<p class="text-xs text-muted-foreground">{m.activities_empty_desc()}</p>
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
					{m.activities_new()}
				</Button>
			</Card.Content>
		</Card.Root>
	{:else}
		<div class="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
			{#each filteredActivities as activity (activity.id)}
				<ActivityCard
					{activity}
					{nowMs}
					onEdit={(a) => {
						editing = a;
						dialogOpen = true;
					}}
					onDelete={(a) => (deleting = a)}
				/>
			{/each}
		</div>
	{/if}
</div>

<ActivityFormDialog
	bind:open={dialogOpen}
	categories={data.categories}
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
			<AlertDialog.Title>{m.activities_delete_confirm_title()}</AlertDialog.Title>
			<AlertDialog.Description>{m.activities_delete_confirm_desc()}</AlertDialog.Description>
		</AlertDialog.Header>
		<AlertDialog.Footer>
			<AlertDialog.Cancel>{m.common_cancel()}</AlertDialog.Cancel>
			<form
				method="POST"
				action="?/delete"
				use:enhance={() => {
					return async ({ result, update }) => {
						deleting = null;
						if (result.type === 'success') toast.success('Activity deleted');
						await update();
					};
				}}
			>
				<input type="hidden" name="id" value={deleting?.id ?? ''} />
				<AlertDialog.Action type="submit" class="bg-destructive text-white hover:bg-destructive/90">
					{m.common_delete()}
				</AlertDialog.Action>
			</form>
		</AlertDialog.Footer>
	</AlertDialog.Content>
</AlertDialog.Root>
