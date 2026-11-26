<script lang="ts">
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import * as Card from '#lib/components/ui/card/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as m from '#lib/paraglide/messages.js';

	interface Props {
		view: 'month' | 'week';
		periodLabel: string;
		prevDate: string;
		nextDate: string;
		todayStr: string;
		anchorDate: string;
	}

	let { view, periodLabel, prevDate, nextDate, todayStr, anchorDate }: Props = $props();
</script>

<Card.Root size="sm">
	<Card.Content class="flex flex-wrap items-center justify-between gap-3">
		<div class="flex items-center gap-2">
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

			<h2 class="ml-1 text-base font-semibold tracking-tight">{periodLabel}</h2>
		</div>

		<div class="flex flex-wrap items-center gap-4">
			<div class="hidden items-center gap-3 text-sm text-muted-foreground md:flex">
				<span class="flex items-center gap-1.5">
					<span class="size-2 rounded-full bg-blue-500"></span>
					{m.calendar_legend_work()}
				</span>
				<span class="flex items-center gap-1.5">
					<span class="size-2 rounded-full bg-emerald-500"></span>
					{m.calendar_legend_routine()}
				</span>
				<span class="flex items-center gap-1.5">
					<span class="size-2 rounded-full bg-violet-500"></span>
					{m.calendar_legend_event()}
				</span>
			</div>

			<div class="flex items-center gap-1 rounded-xl border bg-muted/40 p-1">
				<Button
					href="/calendar?view=month&date={anchorDate}"
					size="sm"
					variant={view === 'month' ? 'default' : 'ghost'}
				>
					{m.calendar_view_month()}
				</Button>
				<Button
					href="/calendar?view=week&date={anchorDate}"
					size="sm"
					variant={view === 'week' ? 'default' : 'ghost'}
				>
					{m.calendar_view_week()}
				</Button>
			</div>
		</div>
	</Card.Content>
</Card.Root>
