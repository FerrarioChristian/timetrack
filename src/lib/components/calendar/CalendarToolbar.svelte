<script lang="ts">
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Search from '@lucide/svelte/icons/search';
	import RotateCcw from '@lucide/svelte/icons/rotate-ccw';
	import Repeat from '@lucide/svelte/icons/repeat';
	import * as Select from '#lib/components/ui/select/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import Combobox, { type ComboboxOption } from '#lib/components/shared/Combobox.svelte';
	import { getCategoryColor } from '#lib/utils/colors.js';
	import type { CalendarTypeFilter } from './calendar-dnd.js';
	import * as m from '#lib/paraglide/messages.js';

	interface Props {
		view: 'month' | 'week';
		periodLabel: string;
		prevDate: string;
		nextDate: string;
		todayStr: string;
		anchorDate: string;
		categories: Array<{ id: string; name: string; color: string }>;
		searchQuery: string;
		selectedType: CalendarTypeFilter;
		selectedCategoryId: string;
		showRoutines: boolean;
		onResetFilters: () => void;
	}

	let {
		view,
		periodLabel,
		prevDate,
		nextDate,
		todayStr,
		anchorDate,
		categories,
		searchQuery = $bindable(),
		selectedType = $bindable(),
		selectedCategoryId = $bindable(),
		showRoutines = $bindable(),
		onResetFilters
	}: Props = $props();

	let categoryOptions = $derived<ComboboxOption[]>([
		{ value: 'all', label: 'All categories' },
		...categories.map((c) => ({
			value: c.id,
			label: c.name,
			dotClass: getCategoryColor(c.color).dotClass
		}))
	]);

	let typeLabel = $derived(
		selectedType === 'all'
			? m.calendar_filter_all_types()
			: selectedType === 'WORK'
				? m.calendar_filter_work()
				: selectedType === 'ROUTINE'
					? m.calendar_filter_routines()
					: m.calendar_filter_events()
	);

	let hasActiveFilters = $derived(
		searchQuery.trim() !== '' ||
			selectedType !== 'all' ||
			selectedCategoryId !== 'all' ||
			!showRoutines
	);
</script>

<div class="flex flex-wrap items-center justify-between gap-3">
	<div class="flex flex-wrap items-center gap-2">
		<div class="flex items-center gap-1">
			<Button
				href="/calendar?view={view}&date={prevDate}"
				variant="outline"
				size="icon-sm"
				aria-label="Previous"
			>
				<ChevronLeft class="size-4" />
			</Button>
			<Button
				href="/calendar?view={view}&date={nextDate}"
				variant="outline"
				size="icon-sm"
				aria-label="Next"
			>
				<ChevronRight class="size-4" />
			</Button>
		</div>

		<Button href="/calendar?view={view}&date={todayStr}" variant="outline" size="sm">
			{m.common_today()}
		</Button>

		<div class="flex items-center gap-1 rounded-lg border bg-muted/40 p-0.5">
			<Button
				href="/calendar?view=week&date={anchorDate}"
				size="xs"
				variant={view === 'week' ? 'default' : 'ghost'}
			>
				{m.calendar_view_week()}
			</Button>
			<Button
				href="/calendar?view=month&date={anchorDate}"
				size="xs"
				variant={view === 'month' ? 'default' : 'ghost'}
			>
				{m.calendar_view_month()}
			</Button>
		</div>

		<h2 class="ml-1 text-base font-semibold tracking-tight">{periodLabel}</h2>
	</div>

	<div class="flex flex-wrap items-center gap-2">
		<div class="relative w-44 sm:w-52">
			<Search
				class="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
			/>
			<Input
				bind:value={searchQuery}
				placeholder={m.calendar_filter_placeholder()}
				class="h-8 pl-8 text-sm"
				aria-label={m.calendar_filter_placeholder()}
			/>
		</div>

		<Select.Root type="single" bind:value={selectedType}>
			<Select.Trigger size="sm" class="min-w-30" aria-label="Filter by type">
				<span data-slot="select-value">{typeLabel}</span>
			</Select.Trigger>
			<Select.Content>
				<Select.Item value="all" label={m.calendar_filter_all_types()} />
				<Select.Item value="WORK" label={m.calendar_filter_work()} />
				<Select.Item value="ROUTINE" label={m.calendar_filter_routines()} />
				<Select.Item value="EVENT" label={m.calendar_filter_events()} />
			</Select.Content>
		</Select.Root>

		{#if categories.length > 0}
			<Combobox
				bind:value={selectedCategoryId}
				options={categoryOptions}
				placeholder="All categories"
				searchPlaceholder="Filter category..."
				class="h-8 min-w-34"
				ariaLabel="Filter by category"
			/>
		{/if}

		<Button
			variant={showRoutines ? 'secondary' : 'outline'}
			size="sm"
			onclick={() => (showRoutines = !showRoutines)}
			title="Toggle routines visibility"
		>
			<Repeat class="size-3.5" />
			{m.calendar_show_routines()}
		</Button>

		{#if hasActiveFilters}
			<Button variant="ghost" size="xs" onclick={onResetFilters}>
				<RotateCcw class="size-3" />
				Reset
			</Button>
		{/if}
	</div>
</div>
