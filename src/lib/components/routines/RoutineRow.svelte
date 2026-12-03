<script lang="ts">
	import { enhance } from '$app/forms';
	import { goto } from '$app/navigation';
	import Check from '@lucide/svelte/icons/check';
	import Timer from '@lucide/svelte/icons/timer';
	import Pencil from '@lucide/svelte/icons/pencil';
	import Clock from '@lucide/svelte/icons/clock';
	import Link2 from '@lucide/svelte/icons/link-2';
	import MoreHorizontal from '@lucide/svelte/icons/more-horizontal';
	import CalendarArrowUp from '@lucide/svelte/icons/calendar-arrow-up';
	import CalendarDays from '@lucide/svelte/icons/calendar-days';
	import CalendarPlus from '@lucide/svelte/icons/calendar-plus';
	import FastForward from '@lucide/svelte/icons/fast-forward';
	import Undo2 from '@lucide/svelte/icons/undo-2';
	import ExternalLink from '@lucide/svelte/icons/external-link';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import Hash from '@lucide/svelte/icons/hash';
	import { toast } from 'svelte-sonner';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import * as DropdownMenu from '#lib/components/ui/dropdown-menu/index.js';
	import * as ContextMenu from '#lib/components/ui/context-menu/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import DatePicker from '#lib/components/shared/DatePicker.svelte';
	import ShortcutHint from '#lib/components/shared/ShortcutHint.svelte';
	import { SHORTCUT_ROW_CLASS } from '#lib/stores/list-navigation.svelte.js';
	import { getCategoryColor } from '#lib/utils/colors.js';
	import { getFocusMeta, getTimeSlotMeta } from '#lib/utils/focus.js';
	import { formatMinSec } from '#lib/utils/duration.js';
	import { postJson, toastWithUndo } from '#lib/utils/toast.js';
	import { routineTimer } from '#lib/stores/routine-timer.svelte.js';
	import type { RoutineView } from '#lib/server/services/routine.service.js';
	import * as m from '#lib/paraglide/messages.js';

	interface Props {
		routine: RoutineView;
		actionPrefix?: string;
		showCategoryBadge?: boolean;
		selected?: boolean;
		onSelect?: () => void;
		onOpenTimer: (routine: RoutineView) => void;
		onEdit: (routine: RoutineView) => void;
		onDelete?: (routine: RoutineView) => void;
	}

	let {
		routine,
		actionPrefix = '',
		showCategoryBadge = false,
		selected = false,
		onSelect,
		onOpenTimer,
		onEdit,
		onDelete
	}: Props = $props();

	let focus = $derived(getFocusMeta(routine.focusLevel));
	let slotMeta = $derived(getTimeSlotMeta(routine.timeSlot));
	let categoryColor = $derived(getCategoryColor(routine.categoryColor));
	let activeTimer = $derived(routineTimer.getTimer(routine.id));

	let completeForm: HTMLFormElement | undefined = $state();
	let postponeForm: HTMLFormElement | undefined = $state();
	let skipForm: HTMLFormElement | undefined = $state();
	let pullForm: HTMLFormElement | undefined = $state();
	let postponeUntilDate = $state('');
	let postponeDialogOpen = $state(false);

	function submitPostpone(untilDate = '') {
		postponeUntilDate = untilDate;
		queueMicrotask(() => postponeForm?.requestSubmit());
	}

	async function handleUndoLast() {
		const ok = await postJson(`/api/routines/${routine.id}/undo`);
		if (ok) {
			toast(`Undid last completion of "${routine.name}"`);
			const { invalidateAll } = await import('$app/navigation');
			await invalidateAll();
		} else {
			toast.error('Could not undo completion');
		}
	}
</script>

<form
	bind:this={postponeForm}
	method="POST"
	action="{actionPrefix}?/postpone"
	class="hidden"
	use:enhance={() => {
		const routineId = routine.id;
		const routineName = routine.name;
		const targetDate = postponeUntilDate;
		return async ({ result, update }) => {
			if (result.type === 'success') {
				postponeDialogOpen = false;
				toastWithUndo(
					targetDate
						? `Postponed "${routineName}" until ${targetDate}`
						: `Postponed "${routineName}" to tomorrow`,
					() => postJson(`/api/routines/${routineId}/clear-schedule`),
					{ undoSuccessMessage: `Restored "${routineName}" to today` }
				);
			}
			await update();
		};
	}}
>
	<input type="hidden" name="id" value={routine.id} />
	{#if postponeUntilDate}
		<input type="hidden" name="untilDate" value={postponeUntilDate} />
	{/if}
</form>

<form
	bind:this={skipForm}
	method="POST"
	action="{actionPrefix}?/skip"
	class="hidden"
	use:enhance={() => {
		const routineId = routine.id;
		const routineName = routine.name;
		return async ({ result, update }) => {
			if (result.type === 'success') {
				toastWithUndo(
					`Skipped occurrence of "${routineName}"`,
					() => postJson(`/api/routines/${routineId}/clear-schedule`),
					{ undoSuccessMessage: `Restored "${routineName}"` }
				);
			}
			await update();
		};
	}}
>
	<input type="hidden" name="id" value={routine.id} />
</form>

<form
	bind:this={pullForm}
	method="POST"
	action="{actionPrefix}?/pullToToday"
	class="hidden"
	use:enhance={() => {
		const routineId = routine.id;
		const routineName = routine.name;
		return async ({ result, update }) => {
			if (result.type === 'success') {
				toastWithUndo(
					`Pulled "${routineName}" to today`,
					() => postJson(`/api/routines/${routineId}/clear-schedule`),
					{ undoSuccessMessage: `Restored "${routineName}" schedule` }
				);
			}
			await update();
		};
	}}
>
	<input type="hidden" name="id" value={routine.id} />
</form>

<ContextMenu.Root>
	<ContextMenu.Trigger>
		{#snippet child({ props })}
			<div
				{...props}
				data-shortcut-row={routine.id}
				data-selected={selected ? 'true' : undefined}
				onclick={() => onSelect?.()}
				class="-mx-2 flex flex-wrap items-start justify-between gap-3 rounded-lg px-2 py-3 transition-colors {SHORTCUT_ROW_CLASS}"
			>
				<div class="flex min-w-0 flex-1 items-start gap-3">
					<form
						bind:this={completeForm}
						method="POST"
						action="{actionPrefix}?/complete"
						use:enhance={() => {
							const routineId = routine.id;
							const routineName = routine.name;
							return async ({ result, update }) => {
								if (result.type === 'success') {
									toastWithUndo(
										`Completed "${routineName}"`,
										() => postJson(`/api/routines/${routineId}/undo`),
										{ undoSuccessMessage: `Undid "${routineName}"` }
									);
								}
								await update();
							};
						}}
					>
						<input type="hidden" name="id" value={routine.id} />
						<Button
							type="submit"
							variant="outline"
							size="icon-sm"
							class="mt-0.5 rounded-full border-emerald-500/40 text-emerald-600 hover:bg-emerald-500 hover:text-white dark:text-emerald-400"
							aria-label={m.routines_quick_complete()}
						>
							<Check class="size-4" />
						</Button>
					</form>

					<div class="min-w-0 flex-1 space-y-1">
						<div class="flex flex-wrap items-center gap-2">
							<span class="size-2 shrink-0 rounded-full {focus.dotClass}" title={focus.label}
							></span>
							<a href="/routines/{routine.id}" class="text-sm font-medium hover:underline">
								{routine.name}
							</a>

							{#if showCategoryBadge && routine.categoryName}
								<Badge variant="outline" class="gap-1.5 font-normal {categoryColor.badgeClass}">
									<span class="size-1.5 rounded-full {categoryColor.dotClass}"></span>
									{routine.categoryName}
								</Badge>
							{/if}

							{#if routine.isPulledEarly}
								<Badge variant="secondary">{m.routines_pulled_early()}</Badge>
							{:else if routine.status === 'OVERDUE'}
								<Badge
									variant="outline"
									class="border-amber-400/50 bg-amber-500/10 text-amber-700 dark:text-amber-300"
								>
									{m.routines_status_overdue({ days: String(routine.daysOverdue) })}
								</Badge>
							{:else if routine.status === 'DUE_TODAY'}
								<Badge
									variant="outline"
									class="border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
								>
									{m.routines_status_due_today()}
								</Badge>
							{/if}

							{#if routine.preferredTime}
								<Badge variant="outline" class="font-mono font-normal tabular-nums">
									{routine.preferredTime}
								</Badge>
							{:else if routine.timeSlot !== 'FLEXIBLE'}
								<Badge variant="outline" class="font-normal text-muted-foreground">
									{slotMeta.label}
								</Badge>
							{/if}
						</div>

						{#if routine.description}
							<p class="text-sm text-muted-foreground">{routine.description}</p>
						{/if}

						{#if routine.checklistItems.length > 0}
							<div class="flex flex-wrap gap-1.5 pt-0.5">
								{#each routine.checklistItems as item (item.id)}
									<span class="rounded-md bg-muted px-2 py-0.5 text-xs text-muted-foreground">
										{item.label}
									</span>
								{/each}
							</div>
						{/if}

						<div class="flex flex-wrap items-center gap-3 pt-0.5 text-xs text-muted-foreground">
							<span class="inline-flex items-center gap-1 font-mono tabular-nums">
								<Clock class="size-3.5" />
								~{routine.estimatedMinutes}m
							</span>
							<span>{routine.recurrenceLabel}</span>
							<span>{focus.label}</span>
							{#if routine.activityName}
								<span class="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400">
									<Link2 class="size-3.5" />
									{routine.activityName}
								</span>
							{/if}
							{#each routine.tags as tag (tag.id)}
								<span class="inline-flex items-center gap-0.5 text-muted-foreground">
									<Hash class="size-3 opacity-70" />
									{tag.name}
								</span>
							{/each}
						</div>
					</div>
				</div>

				<div class="flex shrink-0 items-center gap-1">
					<Button
						variant={activeTimer ? 'default' : 'outline'}
						size="sm"
						class={activeTimer ? 'bg-emerald-600 text-white tabular-nums hover:bg-emerald-700' : ''}
						onclick={() => onOpenTimer(routine)}
					>
						<Timer class="size-4" />
						{#if activeTimer}
							{formatMinSec(routineTimer.getElapsedSeconds(activeTimer))}
						{:else}
							{m.routines_timer()}
						{/if}
					</Button>

					<DropdownMenu.Root>
						<DropdownMenu.Trigger>
							{#snippet child({ props })}
								<Button
									{...props}
									variant="ghost"
									size="icon-sm"
									class="text-muted-foreground"
									aria-label={m.common_actions()}
								>
									<MoreHorizontal class="size-4" />
								</Button>
							{/snippet}
						</DropdownMenu.Trigger>
						<DropdownMenu.Content align="end">
							{#if routine.isDueOrOverdue}
								<DropdownMenu.Item onclick={() => submitPostpone('')}>
									<CalendarArrowUp class="size-4" />
									{m.routines_postpone_tomorrow()}
									<DropdownMenu.Shortcut>
										<ShortcutHint id="routines.postpone" variant="menu" />
									</DropdownMenu.Shortcut>
								</DropdownMenu.Item>
								<DropdownMenu.Item
									onclick={() => {
										postponeUntilDate = '';
										postponeDialogOpen = true;
									}}
								>
									<CalendarDays class="size-4" />
									Postpone until date...
								</DropdownMenu.Item>
								<DropdownMenu.Item onclick={() => skipForm?.requestSubmit()}>
									<FastForward class="size-4" />
									{m.routines_skip_occurrence()}
								</DropdownMenu.Item>
							{:else if routine.status !== 'COMPLETED_TODAY'}
								<DropdownMenu.Item onclick={() => pullForm?.requestSubmit()}>
									<CalendarPlus class="size-4" />
									{m.routines_pull_today()}
								</DropdownMenu.Item>
							{/if}
							{#if routine.lastCompletedDate}
								<DropdownMenu.Item onclick={handleUndoLast}>
									<Undo2 class="size-4" />
									{m.routines_undo_last()}
								</DropdownMenu.Item>
							{/if}
							<DropdownMenu.Separator />
							<DropdownMenu.Item onclick={() => onEdit(routine)}>
								<Pencil class="size-4" />
								{m.common_edit()}
								<DropdownMenu.Shortcut>
									<ShortcutHint id="workspace.edit" variant="menu" />
								</DropdownMenu.Shortcut>
							</DropdownMenu.Item>
							{#if onDelete}
								<DropdownMenu.Item variant="destructive" onclick={() => onDelete(routine)}>
									<Trash2 class="size-4" />
									{m.common_delete()}
								</DropdownMenu.Item>
							{/if}
						</DropdownMenu.Content>
					</DropdownMenu.Root>
				</div>
			</div>
		{/snippet}
	</ContextMenu.Trigger>

	<ContextMenu.Content>
		<ContextMenu.Item onclick={() => completeForm?.requestSubmit()}>
			<Check class="size-4 text-emerald-600" />
			{m.routines_quick_complete()}
			<ContextMenu.Shortcut>
				<ShortcutHint id="routines.complete" variant="menu" />
			</ContextMenu.Shortcut>
		</ContextMenu.Item>
		<ContextMenu.Item onclick={() => onOpenTimer(routine)}>
			<Timer class="size-4" />
			{m.routines_timer()}
			<ContextMenu.Shortcut>
				<ShortcutHint id="workspace.timer" variant="menu" />
			</ContextMenu.Shortcut>
		</ContextMenu.Item>
		<ContextMenu.Item onclick={() => goto(`/routines/${routine.id}`)}>
			<ExternalLink class="size-4" />
			Open details
			<ContextMenu.Shortcut>
				<ShortcutHint id="list.open" variant="menu" />
			</ContextMenu.Shortcut>
		</ContextMenu.Item>
		<ContextMenu.Separator />
		{#if routine.isDueOrOverdue}
			<ContextMenu.Item onclick={() => submitPostpone('')}>
				<CalendarArrowUp class="size-4" />
				{m.routines_postpone_tomorrow()}
				<ContextMenu.Shortcut>
					<ShortcutHint id="routines.postpone" variant="menu" />
				</ContextMenu.Shortcut>
			</ContextMenu.Item>
			<ContextMenu.Item
				onclick={() => {
					postponeUntilDate = '';
					postponeDialogOpen = true;
				}}
			>
				<CalendarDays class="size-4" />
				Postpone until date...
			</ContextMenu.Item>
			<ContextMenu.Item onclick={() => skipForm?.requestSubmit()}>
				<FastForward class="size-4" />
				{m.routines_skip_occurrence()}
			</ContextMenu.Item>
		{:else if routine.status !== 'COMPLETED_TODAY'}
			<ContextMenu.Item onclick={() => pullForm?.requestSubmit()}>
				<CalendarPlus class="size-4" />
				{m.routines_pull_today()}
			</ContextMenu.Item>
		{/if}
		{#if routine.lastCompletedDate}
			<ContextMenu.Item onclick={handleUndoLast}>
				<Undo2 class="size-4" />
				{m.routines_undo_last()}
			</ContextMenu.Item>
		{/if}
		<ContextMenu.Separator />
		<ContextMenu.Item onclick={() => onEdit(routine)}>
			<Pencil class="size-4" />
			{m.common_edit()}
			<ContextMenu.Shortcut>
				<ShortcutHint id="workspace.edit" variant="menu" />
			</ContextMenu.Shortcut>
		</ContextMenu.Item>
		{#if onDelete}
			<ContextMenu.Item variant="destructive" onclick={() => onDelete(routine)}>
				<Trash2 class="size-4" />
				{m.common_delete()}
			</ContextMenu.Item>
		{/if}
	</ContextMenu.Content>
</ContextMenu.Root>

<Dialog.Root bind:open={postponeDialogOpen}>
	<Dialog.Content class="sm:max-w-md">
		<Dialog.Header>
			<Dialog.Title>Postpone "{routine.name}"</Dialog.Title>
			<Dialog.Description>
				Choose the date when this routine should next become due. Once completed on that day, its
				cycle will continue from there.
			</Dialog.Description>
		</Dialog.Header>
		<div class="space-y-2 py-2">
			<Label>Next due date</Label>
			<DatePicker bind:value={postponeUntilDate} placeholder="Pick a date..." class="w-full" />
		</div>
		<Dialog.Footer>
			<Button type="button" variant="ghost" onclick={() => (postponeDialogOpen = false)}>
				{m.common_cancel()}
			</Button>
			<Button
				type="button"
				disabled={!postponeUntilDate}
				onclick={() => submitPostpone(postponeUntilDate)}
			>
				Save date
			</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>
