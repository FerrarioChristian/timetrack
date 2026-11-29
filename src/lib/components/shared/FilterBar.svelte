<script lang="ts">
	import type { Snippet } from 'svelte';
	import Layers from '@lucide/svelte/icons/layers';
	import Search from '@lucide/svelte/icons/search';
	import * as Select from '#lib/components/ui/select/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import Combobox, { type ComboboxOption } from '#lib/components/shared/Combobox.svelte';
	import { getCategoryColor } from '#lib/utils/colors.js';
	import { FOCUS_LEVELS, FOCUS_LEVEL_META, type FocusLevel } from '#lib/utils/focus.js';

	interface Props {
		showSearch?: boolean;
		search?: string;
		searchPlaceholder?: string;
		typeOptions?: Array<{ value: string; label: string }>;
		selectedType?: string;
		categories?: Array<{ id: string; name: string; color: string }>;
		includeUncategorized?: boolean;
		selectedCategoryId?: string;
		groups?: Array<{ id: string; name: string; color?: string }>;
		includeStandalone?: boolean;
		selectedGroupId?: string;
		tags?: Array<{ id: string; name: string; color: string }>;
		selectedTagId?: string;
		showFocus?: boolean;
		selectedFocusLevels?: FocusLevel[];
		activeGroupBadgeName?: string | null;
		onClearGroupBadge?: () => void;
		hasActiveFilters?: boolean;
		onReset?: () => void;
		trailing?: Snippet;
	}

	let {
		showSearch = true,
		search = $bindable(''),
		searchPlaceholder = 'Search...',
		typeOptions,
		selectedType = $bindable('all'),
		categories,
		includeUncategorized = false,
		selectedCategoryId = $bindable('all'),
		groups,
		includeStandalone = false,
		selectedGroupId = $bindable('all'),
		tags,
		selectedTagId = $bindable('all'),
		showFocus = true,
		selectedFocusLevels = $bindable<FocusLevel[]>([]),
		activeGroupBadgeName = null,
		onClearGroupBadge,
		hasActiveFilters = false,
		onReset,
		trailing
	}: Props = $props();

	let categoryOptions = $derived<ComboboxOption[]>(
		categories
			? [
					{ value: 'all', label: 'All categories' },
					...categories.map((c) => ({
						value: c.id,
						label: c.name,
						dotClass: getCategoryColor(c.color).dotClass
					})),
					...(includeUncategorized ? [{ value: 'uncategorized', label: 'Uncategorized' }] : [])
				]
			: []
	);

	let groupOptions = $derived<ComboboxOption[]>(
		groups
			? [
					{ value: 'all', label: 'All groups' },
					...(includeStandalone
						? [{ value: '__standalone__', label: 'Standalone (no group)' }]
						: []),
					...groups.map((g) => ({
						value: g.id,
						label: g.name,
						dotClass: g.color ? getCategoryColor(g.color).dotClass : undefined
					}))
				]
			: []
	);

	let tagOptions = $derived<ComboboxOption[]>(
		tags
			? [
					{ value: 'all', label: 'All tags' },
					...tags.map((t) => ({
						value: t.id,
						label: `#${t.name}`,
						dotClass: getCategoryColor(t.color).dotClass
					}))
				]
			: []
	);

	let typeTriggerLabel = $derived(
		typeOptions?.find((opt) => opt.value === selectedType)?.label ?? 'All types'
	);

	let focusTriggerLabel = $derived.by(() => {
		if (selectedFocusLevels.length === 0 || selectedFocusLevels.length === FOCUS_LEVELS.length) {
			return 'All focus levels';
		}
		if (selectedFocusLevels.length === 1) {
			return FOCUS_LEVEL_META[selectedFocusLevels[0]].label;
		}
		return `${selectedFocusLevels.length} focus levels`;
	});
</script>

<div class="flex flex-wrap items-center justify-between gap-2.5">
	<div class="flex flex-1 flex-wrap items-center gap-2">
		{#if showSearch}
			<div class="relative w-full sm:w-72">
				<Search
					class="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground"
				/>
				<Input
					bind:value={search}
					placeholder={searchPlaceholder}
					class="h-8 pl-8 text-sm"
					aria-label={searchPlaceholder}
				/>
			</div>
		{/if}

		{#if typeOptions && typeOptions.length > 0}
			<Select.Root type="single" bind:value={selectedType}>
				<Select.Trigger class="h-8 w-full sm:w-44" aria-label="Filter by type">
					<span data-slot="select-value">{typeTriggerLabel}</span>
				</Select.Trigger>
				<Select.Content>
					{#each typeOptions as opt (opt.value)}
						<Select.Item value={opt.value} label={opt.label} />
					{/each}
				</Select.Content>
			</Select.Root>
		{/if}

		{#if categories && categories.length > 0}
			<Combobox
				bind:value={selectedCategoryId}
				options={categoryOptions}
				placeholder="All categories"
				searchPlaceholder="Search categories..."
				class="h-8 w-full sm:w-44"
				ariaLabel="Filter by category"
			/>
		{/if}

		{#if groups && groups.length > 0}
			<Combobox
				bind:value={selectedGroupId}
				options={groupOptions}
				placeholder="All groups"
				searchPlaceholder="Search groups..."
				class="h-8 w-full sm:w-44"
				ariaLabel="Filter by group"
			/>
		{/if}

		{#if tags && tags.length > 0}
			<Combobox
				bind:value={selectedTagId}
				options={tagOptions}
				placeholder="All tags"
				searchPlaceholder="Search tags..."
				class="h-8 w-full sm:w-44"
				ariaLabel="Filter by tag"
			/>
		{/if}

		{#if showFocus}
			<Select.Root type="multiple" bind:value={selectedFocusLevels}>
				<Select.Trigger class="h-8 w-full sm:w-44" aria-label="Filter by focus level">
					<span data-slot="select-value" class="flex items-center gap-1.5 truncate">
						{#if selectedFocusLevels.length > 0 && selectedFocusLevels.length < FOCUS_LEVELS.length}
							<span class="flex items-center gap-1">
								{#each selectedFocusLevels as lvl (lvl)}
									<span class="size-2 rounded-full {FOCUS_LEVEL_META[lvl].dotClass}"></span>
								{/each}
							</span>
						{/if}
						{focusTriggerLabel}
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
		{/if}

		{#if activeGroupBadgeName}
			<Badge variant="secondary" class="h-8 gap-1.5 px-2.5">
				<Layers class="size-3" />
				{activeGroupBadgeName}
				{#if onClearGroupBadge}
					<button
						type="button"
						onclick={onClearGroupBadge}
						class="ml-0.5 hover:text-foreground"
						aria-label="Clear group filter"
					>
						×
					</button>
				{/if}
			</Badge>
		{/if}

		{#if hasActiveFilters && onReset}
			<Button variant="ghost" size="xs" onclick={onReset}>Reset</Button>
		{/if}
	</div>

	{#if trailing}
		<div class="flex shrink-0 items-center gap-2">
			{@render trailing()}
		</div>
	{/if}
</div>
