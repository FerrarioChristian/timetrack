<script lang="ts">
	import { enhance } from '$app/forms';
	import Plus from '@lucide/svelte/icons/plus';
	import Search from '@lucide/svelte/icons/search';
	import ListChecks from '@lucide/svelte/icons/list-checks';
	import { toast } from 'svelte-sonner';
	import * as Card from '#lib/components/ui/card/index.js';
	import * as AlertDialog from '#lib/components/ui/alert-dialog/index.js';
	import * as Select from '#lib/components/ui/select/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Switch } from '#lib/components/ui/switch/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import ActivityGroupList, {
		type ActivityCategoryGroup
	} from '#lib/components/activities/ActivityGroupList.svelte';
	import ActivityFormDialog from '#lib/components/activities/ActivityFormDialog.svelte';
	import Combobox, { type ComboboxOption } from '#lib/components/shared/Combobox.svelte';
	import { getCategoryColor } from '#lib/utils/colors.js';
	import { FOCUS_LEVELS, FOCUS_LEVEL_META, type FocusLevel } from '#lib/utils/focus.js';
	import type { ActivitySummaryItem } from '#lib/server/services/activity.service.js';
	import * as m from '#lib/paraglide/messages.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let search = $state('');
	let selectedCategory = $state<string>('all');
	let selectedFocus = $state<'all' | FocusLevel>('all');
	let selectedTagId = $state<string>('all');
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

	let categoryOptions = $derived<ComboboxOption[]>([
		{ value: 'all', label: 'All categories' },
		...data.categories.map((cat) => ({
			value: cat.id,
			label: cat.name,
			dotClass: getCategoryColor(cat.color).dotClass
		})),
		{ value: 'uncategorized', label: m.common_uncategorized() }
	]);

	let tagOptions = $derived<ComboboxOption[]>([
		{ value: 'all', label: 'All tags' },
		...data.tags.map((t) => ({
			value: t.id,
			label: `#${t.name}`,
			dotClass: getCategoryColor(t.color).dotClass,
			keywords: [t.name]
		}))
	]);

	let selectedFocusLabel = $derived(
		selectedFocus === 'all' ? 'All focus levels' : FOCUS_LEVEL_META[selectedFocus].label
	);

	let filteredActivities = $derived.by(() => {
		const q = search.trim().toLowerCase();
		return data.activities.filter((a) => {
			if (!showArchived && a.archivedAt !== null) return false;
			if (selectedCategory !== 'all') {
				if (selectedCategory === 'uncategorized' && a.categoryId !== null) return false;
				if (selectedCategory !== 'uncategorized' && a.categoryId !== selectedCategory) return false;
			}
			if (selectedFocus !== 'all' && a.focusLevel !== selectedFocus) return false;
			if (selectedTagId !== 'all' && !a.tags.some((t) => t.id === selectedTagId)) return false;
			if (q) {
				const haystack =
					`${a.name} ${a.description ?? ''} ${a.categoryName ?? ''} ${a.tags.map((t) => t.name).join(' ')} ${a.openTodos.map((t) => t.title).join(' ')}`.toLowerCase();
				if (!haystack.includes(q)) return false;
			}
			return true;
		});
	});

	let groupedActivities = $derived.by<ActivityCategoryGroup[]>(() => {
		const groupsByKey: Record<string, ActivityCategoryGroup> = {};
		for (const act of filteredActivities) {
			const key = act.categoryId ?? '__uncategorized__';
			let grp = groupsByKey[key];
			if (!grp) {
				grp = {
					key,
					name: act.categoryName ?? m.common_uncategorized(),
					color: act.categoryColor,
					weekSeconds: 0,
					items: []
				};
				groupsByKey[key] = grp;
			}
			grp.weekSeconds += act.weekSeconds;
			grp.items.push(act);
		}
		return Object.values(groupsByKey).sort((a, b) => {
			if (a.key === '__uncategorized__') return 1;
			if (b.key === '__uncategorized__') return -1;
			return a.name.localeCompare(b.name);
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
		<div class="flex flex-wrap items-center gap-2.5">
			<div class="relative w-full max-w-xs sm:w-64">
				<Search
					class="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
				/>
				<Input bind:value={search} placeholder={m.common_search()} class="pl-8" />
			</div>

			<Combobox
				bind:value={selectedCategory}
				options={categoryOptions}
				placeholder="All categories"
				searchPlaceholder="Search categories..."
				class="min-w-44"
				ariaLabel="Filter by category"
			/>

			<Select.Root type="single" bind:value={selectedFocus}>
				<Select.Trigger class="min-w-40">
					<span data-slot="select-value">{selectedFocusLabel}</span>
				</Select.Trigger>
				<Select.Content>
					<Select.Item value="all" label="All focus levels" />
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

			{#if data.tags.length > 0}
				<Combobox
					bind:value={selectedTagId}
					options={tagOptions}
					placeholder="All tags"
					searchPlaceholder="Search tags..."
					class="min-w-40"
					ariaLabel="Filter by tag"
				/>
			{/if}
		</div>

		<div class="flex items-center gap-2">
			<Switch id="show-archived" bind:checked={showArchived} />
			<Label for="show-archived" class="text-sm text-muted-foreground">
				{m.common_show_archived()}
			</Label>
		</div>
	</div>

	{#if groupedActivities.length === 0}
		<Card.Root class="border-dashed">
			<Card.Content class="flex flex-col items-center justify-center gap-3 py-14 text-center">
				<div class="flex size-10 items-center justify-center rounded-lg bg-muted">
					<ListChecks class="size-5 text-muted-foreground" />
				</div>
				<div class="space-y-1">
					<p class="text-sm font-medium">{m.activities_empty_title()}</p>
					<p class="text-sm text-muted-foreground">{m.activities_empty_desc()}</p>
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
		<ActivityGroupList
			groups={groupedActivities}
			{nowMs}
			onEdit={(a) => {
				editing = a;
				dialogOpen = true;
			}}
			onDelete={(a) => (deleting = a)}
		/>
	{/if}
</div>

<ActivityFormDialog
	bind:open={dialogOpen}
	categories={data.categories}
	tags={data.tags}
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
				<AlertDialog.Action type="submit" variant="destructive">
					{m.common_delete()}
				</AlertDialog.Action>
			</form>
		</AlertDialog.Footer>
	</AlertDialog.Content>
</AlertDialog.Root>
