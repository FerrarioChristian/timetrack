<script lang="ts">
	import { getLocalTimeZone, parseDate } from '@internationalized/date';
	import type { DateRange } from 'bits-ui';
	import CalendarIcon from '@lucide/svelte/icons/calendar';
	import * as Popover from '#lib/components/ui/popover/index.js';
	import { RangeCalendar } from '#lib/components/ui/range-calendar/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { cn } from '#lib/utils.js';
	import { getIntlLocale } from '#lib/utils/i18n.js';
	import * as m from '#lib/paraglide/messages.js';

	interface Props {
		from: string;
		to: string;
		isActive?: boolean;
		class?: string;
		ariaLabel?: string;
		onRangeSelect: (from: string, to: string) => void;
	}

	let {
		from,
		to,
		isActive = false,
		class: className = '',
		ariaLabel = m.picker_select_range(),
		onRangeSelect
	}: Props = $props();

	let open = $state(false);
	let draftRange = $state<DateRange | undefined>(undefined);

	function safeParse(iso: string) {
		if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return undefined;
		try {
			return parseDate(iso);
		} catch {
			return undefined;
		}
	}

	$effect(() => {
		if (open) {
			const start = safeParse(from);
			const end = safeParse(to);
			draftRange = start || end ? { start, end } : undefined;
		}
	});

	let formattedLabel = $derived.by(() => {
		const start = safeParse(from);
		const end = safeParse(to);
		if (!start || !end) return m.picker_custom_range();
		try {
			const fmt = new Intl.DateTimeFormat(getIntlLocale(), {
				month: 'short',
				day: 'numeric'
			});
			const s = fmt.format(start.toDate(getLocalTimeZone()));
			const e = fmt.format(end.toDate(getLocalTimeZone()));
			return s === e ? s : `${s} – ${e}`;
		} catch {
			return `${from} – ${to}`;
		}
	});

	function applyDraft() {
		if (draftRange?.start && draftRange?.end) {
			const s = draftRange.start.toString();
			const e = draftRange.end.toString();
			open = false;
			if (s <= e) {
				onRangeSelect(s, e);
			} else {
				onRangeSelect(e, s);
			}
		}
	}
</script>

<Popover.Root bind:open>
	<Popover.Trigger>
		{#snippet child({ props })}
			<Button
				{...props}
				size="sm"
				variant={isActive ? 'default' : 'outline'}
				aria-label={ariaLabel}
				class={cn('gap-1.5 font-normal', className)}
			>
				<CalendarIcon class="size-3.5 shrink-0" />
				<span class="tabular-nums">{formattedLabel}</span>
			</Button>
		{/snippet}
	</Popover.Trigger>

	<Popover.Content class="w-auto p-0" align="end">
		<RangeCalendar
			bind:value={draftRange}
			numberOfMonths={2}
			captionLayout="dropdown"
			locale={getIntlLocale()}
			weekStartsOn={1}
		/>
		<div class="flex items-center justify-between gap-2 border-t px-3 py-2">
			<span class="text-xs text-muted-foreground tabular-nums">
				{#if draftRange?.start && draftRange?.end}
					{draftRange.start.toString()} → {draftRange.end.toString()}
				{:else if draftRange?.start}
					{m.picker_select_end_date()}
				{:else}
					{m.picker_select_start_date()}
				{/if}
			</span>
			<div class="flex items-center gap-1.5">
				<Button type="button" variant="ghost" size="xs" onclick={() => (open = false)}>
					{m.common_cancel()}
				</Button>
				<Button
					type="button"
					size="xs"
					disabled={!draftRange?.start || !draftRange?.end}
					onclick={applyDraft}
				>
					{m.common_apply()}
				</Button>
			</div>
		</div>
	</Popover.Content>
</Popover.Root>
