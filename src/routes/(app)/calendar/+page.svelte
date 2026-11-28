<script lang="ts">
	import Plus from '@lucide/svelte/icons/plus';
	import { Button } from '#lib/components/ui/button/index.js';
	import CalendarKpiStrip from '#lib/components/calendar/CalendarKpiStrip.svelte';
	import CalendarToolbar from '#lib/components/calendar/CalendarToolbar.svelte';
	import CalendarMonthGrid from '#lib/components/calendar/CalendarMonthGrid.svelte';
	import CalendarWeekGrid from '#lib/components/calendar/CalendarWeekGrid.svelte';
	import DayAgendaSheet from '#lib/components/calendar/DayAgendaSheet.svelte';
	import PlanItemDialog, {
		type PlanItemFormData
	} from '#lib/components/calendar/PlanItemDialog.svelte';
	import * as m from '#lib/paraglide/messages.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let selectedDateStr = $state<string | null>(null);
	let sheetOpen = $state(false);
	let planDialogOpen = $state(false);
	let planDefaultDate = $state('');
	let editingPlan = $state<PlanItemFormData | null>(null);

	// Keep the open DayAgendaSheet automatically fresh whenever `data.calendar` updates after actions!
	let selectedDay = $derived(
		selectedDateStr ? (data.calendar.days.find((d) => d.date === selectedDateStr) ?? null) : null
	);

	function openDay(dateStr: string) {
		selectedDateStr = dateStr;
		sheetOpen = true;
	}

	function openCreatePlan(dateStr: string) {
		editingPlan = null;
		planDefaultDate = dateStr;
		planDialogOpen = true;
	}
</script>

<svelte:head>
	<title>{m.calendar_title()} · {m.app_name()}</title>
</svelte:head>

<div class="space-y-5">
	<div class="flex flex-wrap items-center justify-between gap-3">
		<div>
			<h1 class="text-2xl font-semibold tracking-tight">{m.calendar_title()}</h1>
			<p class="text-sm text-muted-foreground">{m.calendar_subtitle()}</p>
		</div>
		<Button onclick={() => openCreatePlan(data.calendar.todayStr)}>
			<Plus class="size-4" />
			{m.calendar_new_item()}
		</Button>
	</div>

	<CalendarKpiStrip kpis={data.calendar.kpis} />

	<CalendarToolbar
		view={data.calendar.view}
		periodLabel={data.calendar.periodLabel}
		prevDate={data.calendar.prevDate}
		nextDate={data.calendar.nextDate}
		todayStr={data.calendar.todayStr}
		anchorDate={data.calendar.anchorDate}
	/>

	{#if data.calendar.view === 'week'}
		<CalendarWeekGrid
			days={data.calendar.days}
			onSelectDay={(d) => openDay(d.date)}
			onAddForDate={(dateStr) => openCreatePlan(dateStr)}
		/>
	{:else}
		<CalendarMonthGrid days={data.calendar.days} onSelectDay={(d) => openDay(d.date)} />
	{/if}
</div>

<DayAgendaSheet
	bind:open={sheetOpen}
	day={selectedDay}
	onAddPlan={(dateStr) => openCreatePlan(dateStr)}
	onEditWorkTarget={(wt) => {
		editingPlan = {
			id: wt.id,
			date: wt.date,
			title: wt.title,
			itemType: 'WORK_TARGET',
			plannedMinutes: wt.plannedMinutes,
			startTime: wt.startTime,
			activityId: wt.activityId,
			notes: wt.notes
		};
		planDefaultDate = wt.date;
		planDialogOpen = true;
	}}
	onEditEvent={(ev) => {
		editingPlan = {
			id: ev.id,
			date: ev.date,
			title: ev.title,
			itemType: 'EVENT',
			plannedMinutes: ev.plannedMinutes,
			categoryId: ev.categoryId,
			startTime: ev.startTime,
			notes: ev.notes
		};
		planDefaultDate = ev.date;
		planDialogOpen = true;
	}}
/>

<PlanItemDialog
	bind:open={planDialogOpen}
	defaultDate={planDefaultDate || data.calendar.todayStr}
	activities={data.activities}
	categories={data.categories}
	editing={editingPlan}
	onClose={() => {
		planDialogOpen = false;
		editingPlan = null;
	}}
/>
