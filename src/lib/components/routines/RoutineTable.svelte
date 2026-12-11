<script lang="ts">
	import { enhance } from '$app/forms';
	import { goto, invalidateAll } from '$app/navigation';
	import { SvelteSet } from 'svelte/reactivity';
	import Check from '@lucide/svelte/icons/check';
	import Undo2 from '@lucide/svelte/icons/undo-2';
	import Timer from '@lucide/svelte/icons/timer';
	import Pencil from '@lucide/svelte/icons/pencil';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import Search from '@lucide/svelte/icons/search';
	import MoreHorizontal from '@lucide/svelte/icons/more-horizontal';
	import CalendarArrowUp from '@lucide/svelte/icons/calendar-arrow-up';
	import CalendarDays from '@lucide/svelte/icons/calendar-days';
	import CalendarPlus from '@lucide/svelte/icons/calendar-plus';
	import ExternalLink from '@lucide/svelte/icons/external-link';
	import FastForward from '@lucide/svelte/icons/fast-forward';
	import Hash from '@lucide/svelte/icons/hash';
	import { toast } from 'svelte-sonner';
	import * as Table from '#lib/components/ui/table/index.js';
	import * as Select from '#lib/components/ui/select/index.js';
	import * as DropdownMenu from '#lib/components/ui/dropdown-menu/index.js';
	import * as ContextMenu from '#lib/components/ui/context-menu/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import Combobox, { type ComboboxOption } from '#lib/components/shared/Combobox.svelte';
	import DatePromptDialog from '#lib/components/shared/DatePromptDialog.svelte';
	import ShortcutHint from '#lib/components/shared/ShortcutHint.svelte';
	import { routineTimer } from '#lib/stores/routine-timer.svelte.js';
	import { useShortcuts } from '#lib/stores/commands.svelte.js';
	import { createListNavigation, SHORTCUT_ROW_CLASS } from '#lib/stores/list-navigation.svelte.js';
	import { getCategoryColor } from '#lib/utils/colors.js';
	import { formatRecurrenceLabel } from '#lib/utils/i18n.js';
	import {
		FOCUS_LEVELS,
		FOCUS_LEVEL_META,
		getFocusMeta,
		type FocusLevel
	} from '#lib/utils/focus.js';
	import { postFormAction, postJson, toastWithUndo } from '#lib/utils/toast.js';
	import type { RoutineGroupView } from '#lib/server/services/routine-group.service.js';
	import type { RoutineView } from '#lib/server/services/routine.service.js';
	import type { TagRef } from '#lib/server/services/tag.service.js';
	import * as m from '#lib/paraglide/messages.js';

	interface Props {
		routines: RoutineView[];
		groups: RoutineGroupView[];
		tags?: TagRef[];
		active?: boolean;
		onOpenTimer: (routine: RoutineView) => void;
		onEdit: (routine: RoutineView) => void;
		onDelete: (routine: RoutineView) => void;
	}

	let {
		routines,
		groups,
		tags = [],
		active = true,
		onOpenTimer,
		onEdit,
		onDelete
	}: Props = $props();
	let search = $state('');
	let searchInputEl = $state<HTMLInputElement | null>(null);
	let searchFocused = $state(false);
	let ignoreNextSlash = false;
	let selectedGroupId = $state<string>('all');
	let selectedFocus = $state<'all' | FocusLevel>('all');
	let selectedTagId = $state<string>('all');

	let groupOptions = $derived<ComboboxOption[]>([
		{ value: 'all', label: m.common_all_groups() },
		{ value: '__standalone__', label: m.common_standalone_no_group() },
		...groups.map((g) => ({
			value: g.id,
			label: g.name,
			dotClass: g.categoryName ? getCategoryColor(g.categoryColor).dotClass : undefined,
			keywords: g.categoryName ? [g.categoryName] : undefined
		}))
	]);

	let tagOptions = $derived<ComboboxOption[]>([
		{ value: 'all', label: m.common_all_tags() },
		...tags.map((t) => ({
			value: t.id,
			label: `#${t.name}`,
			dotClass: getCategoryColor(t.color).dotClass,
			keywords: [t.name]
		}))
	]);

	let selectedFocusLabel = $derived(
		selectedFocus === 'all' ? m.common_all_focus_levels() : FOCUS_LEVEL_META[selectedFocus].label
	);

	let filtered = $derived.by(() => {
		const q = search.trim().toLowerCase();
		return routines.filter((r) => {
			if (selectedGroupId === '__standalone__') {
				if (r.groupIds.length > 0) return false;
			} else if (selectedGroupId !== 'all') {
				if (!r.groupIds.includes(selectedGroupId)) return false;
			}
			if (selectedFocus !== 'all' && r.focusLevel !== selectedFocus) return false;
			if (selectedTagId !== 'all' && !r.tags.some((t) => t.id === selectedTagId)) return false;
			if (q) {
				const haystack =
					`${r.name} ${r.sessionGroup} ${r.categoryName ?? ''} ${r.tags.map((t) => t.name).join(' ')} ${r.description ?? ''}`.toLowerCase();
				if (!haystack.includes(q)) return false;
			}
			return true;
		});
	});

	const pendingRoutineIds = new SvelteSet<string>();
	let postponeTarget = $state<RoutineView | null>(null);
	let postponeDialogDate = $state('');

	async function triggerRowAction(
		type: 'complete' | 'undo' | 'postpone' | 'skip' | 'pullToToday',
		routine: RoutineView,
		untilDate = ''
	) {
		if (pendingRoutineIds.has(routine.id)) return;
		pendingRoutineIds.add(routine.id);
		try {
			let ok = false;
			if (type === 'complete') {
				ok = await postJson(`/api/routines/${routine.id}/complete`);
			} else if (type === 'undo') {
				ok = await postJson(`/api/routines/${routine.id}/undo`);
			} else {
				ok = await postFormAction(`?/${type}`, { id: routine.id, untilDate });
			}
			if (!ok) {
				toast.error(m.common_action_failed());
				return;
			}
			if (type === 'postpone') postponeTarget = null;
			await invalidateAll();
			if (type === 'complete') {
				toastWithUndo(
					m.routines_completed_toast({ name: routine.name }),
					() => postJson(`/api/routines/${routine.id}/undo`),
					{ undoSuccessMessage: m.routines_undid_toast({ name: routine.name }) }
				);
			} else if (type === 'undo') {
				toast(m.routines_undid_label_toast({ name: routine.name }));
			} else if (type === 'postpone') {
				toastWithUndo(
					untilDate
						? m.routines_postponed_date_toast({ name: routine.name, date: untilDate })
						: m.routines_postponed_tomorrow_toast({ name: routine.name }),
					() => postJson(`/api/routines/${routine.id}/clear-schedule`),
					{ undoSuccessMessage: m.routines_restored_today_toast({ name: routine.name }) }
				);
			} else if (type === 'skip') {
				toastWithUndo(
					m.routines_skipped_toast({ name: routine.name }),
					() => postJson(`/api/routines/${routine.id}/clear-schedule`),
					{ undoSuccessMessage: m.common_restored_toast({ title: routine.name }) }
				);
			} else if (type === 'pullToToday') {
				toastWithUndo(
					m.routines_pulled_today_toast({ name: routine.name }),
					() => postJson(`/api/routines/${routine.id}/clear-schedule`),
					{ undoSuccessMessage: m.routines_restored_schedule_toast({ name: routine.name }) }
				);
			}
		} catch {
			toast.error(m.common_action_failed());
		} finally {
			pendingRoutineIds.delete(routine.id);
		}
	}

	const tableNav = createListNavigation({
		getItems: () => filtered,
		getId: (r) => r.id,
		onOpen: (r) => {
			void goto(`/routines/${r.id}`);
		},
		when: () => active
	});

	useShortcuts(
		{
			'page.focusSearch': () => {
				ignoreNextSlash = true;
				requestAnimationFrame(() => {
					searchInputEl?.focus();
					searchInputEl?.select();
					setTimeout(() => {
						ignoreNextSlash = false;
					}, 50);
				});
			}
		},
		{ when: () => active }
	);

	function handleSearchInput(event: Event) {
		if (!ignoreNextSlash) return;
		ignoreNextSlash = false;
		const input = event.currentTarget as HTMLInputElement;
		if (input.value === '/') {
			search = '';
			input.value = '';
		}
	}

	useShortcuts(
		{
			'workspace.timer': () => {
				if (tableNav.selectedItem)
					void routineTimer.startDirect(tableNav.selectedItem, 'stopwatch');
			},
			'routines.openTimer': () => {
				if (tableNav.selectedItem) onOpenTimer(tableNav.selectedItem);
			},
			'workspace.countdown': () => {
				if (tableNav.selectedItem)
					void routineTimer.startDirect(tableNav.selectedItem, 'countdown');
			},
			'routines.complete': {
				run: () => {
					if (tableNav.selectedItem) void triggerRowAction('complete', tableNav.selectedItem);
				},
				when: () =>
					Boolean(
						tableNav.selectedItem &&
						tableNav.selectedItem.status !== 'COMPLETED_TODAY' &&
						!pendingRoutineIds.has(tableNav.selectedItem.id)
					)
			},
			'workspace.edit': () => {
				if (tableNav.selectedItem) onEdit(tableNav.selectedItem);
			},
			'routines.postpone': {
				run: () => {
					if (tableNav.selectedItem) void triggerRowAction('postpone', tableNav.selectedItem);
				},
				when: () => Boolean(tableNav.selectedItem?.isDueOrOverdue)
			}
		},
		{ when: () => active && tableNav.selectedItem !== null }
	);

	function handleSearchKeydown(event: KeyboardEvent) {
		if (event.key === 'Escape') {
			event.preventDefault();
			event.stopPropagation();
			if (search.length > 0) {
				search = '';
			} else {
				searchInputEl?.blur();
			}
		}
	}
</script>

<div class="space-y-4">
	<div class="flex flex-wrap items-center gap-2.5">
		<div class="relative w-full max-w-xs">
			<Search
				class="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
			/>
			<Input
				bind:ref={searchInputEl}
				bind:value={search}
				placeholder={m.common_search()}
				class="pr-8 pl-8"
				onfocus={() => (searchFocused = true)}
				onblur={() => (searchFocused = false)}
				oninput={handleSearchInput}
				onkeydown={handleSearchKeydown}
			/>
			{#if !searchFocused && search.length === 0}
				<ShortcutHint
					id="page.focusSearch"
					variant="kbd"
					class="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2"
				/>
			{/if}
		</div>

		<Combobox
			bind:value={selectedGroupId}
			options={groupOptions}
			placeholder={m.common_all_groups()}
			searchPlaceholder={m.filter_search_groups()}
			class="min-w-44"
			ariaLabel={m.filter_by_group()}
		/>

		<Select.Root type="single" bind:value={selectedFocus}>
			<Select.Trigger class="min-w-40">
				<span data-slot="select-value">{selectedFocusLabel}</span>
			</Select.Trigger>
			<Select.Content>
				<Select.Item value="all" label={m.common_all_focus_levels()} />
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

		{#if tags.length > 0}
			<Combobox
				bind:value={selectedTagId}
				options={tagOptions}
				placeholder={m.common_all_tags()}
				searchPlaceholder={m.filter_search_tags()}
				class="min-w-40"
				ariaLabel={m.filter_by_tag()}
			/>
		{/if}
	</div>

	<div class="overflow-hidden rounded-2xl border">
		{#if filtered.length === 0}
			<div class="py-12 text-center text-sm text-muted-foreground">
				{m.routines_empty_all()}
			</div>
		{:else}
			<Table.Root>
				<Table.Header>
					<Table.Row>
						<Table.Head>{m.routines_col_routine()}</Table.Head>
						<Table.Head class="hidden lg:table-cell">{m.routines_session_group()}</Table.Head>
						<Table.Head class="hidden md:table-cell">{m.routines_recurrence()}</Table.Head>
						<Table.Head class="text-right">{m.routines_col_est()}</Table.Head>
						<Table.Head>{m.common_status()}</Table.Head>
						<Table.Head class="w-28 text-right">{m.common_actions()}</Table.Head>
					</Table.Row>
				</Table.Header>
				<Table.Body>
					{#each filtered as r (r.id)}
						{@const focus = getFocusMeta(r.focusLevel)}
						<ContextMenu.Root>
							<ContextMenu.Trigger>
								{#snippet child({ props })}
									<Table.Row
										{...props}
										data-shortcut-row={r.id}
										data-selected={tableNav.isSelected(r.id) ? 'true' : undefined}
										onclick={() => tableNav.select(r.id)}
										class={SHORTCUT_ROW_CLASS}
									>
										<Table.Cell>
											<div class="flex items-center gap-2">
												<span
													class="size-2 shrink-0 rounded-full {focus.dotClass}"
													title={focus.label}
												></span>
												<div class="min-w-0">
													<a
														href="/routines/{r.id}"
														class="block truncate font-medium hover:underline"
													>
														{r.name}
													</a>
													{#if r.tags.length > 0}
														<div
															class="mt-0.5 flex flex-wrap gap-1.5 text-xs text-muted-foreground"
														>
															{#each r.tags as tag (tag.id)}
																<span class="inline-flex items-center gap-0.5">
																	<Hash class="size-2.5 opacity-70" />{tag.name}
																</span>
															{/each}
														</div>
													{/if}
													<p class="text-xs text-muted-foreground lg:hidden">
														{r.sessionGroup}
														{#if r.preferredTime}
															· {r.preferredTime}
														{/if}
													</p>
												</div>
											</div>
										</Table.Cell>
										<Table.Cell class="hidden text-muted-foreground lg:table-cell">
											{#if r.groups.length > 0}
												<div class="flex flex-wrap gap-1">
													{#each r.groups as g (g.id)}
														<Badge variant="secondary" class="font-normal">{g.name}</Badge>
													{/each}
												</div>
											{:else}
												<span class="text-xs text-muted-foreground">
													{m.routines_standalone_badge()}
												</span>
											{/if}
										</Table.Cell>
										<Table.Cell class="hidden text-muted-foreground md:table-cell">
											<span>{formatRecurrenceLabel(r)}</span>
											{#if r.preferredTime}
												<span class="ml-1.5 font-mono text-xs tabular-nums">{r.preferredTime}</span>
											{/if}
										</Table.Cell>
										<Table.Cell class="text-right font-mono tabular-nums">
											{r.estimatedMinutes}m
										</Table.Cell>
										<Table.Cell>
											{#if r.status === 'OVERDUE'}
												<Badge
													variant="outline"
													class="border-amber-400/50 bg-amber-500/10 text-amber-700 dark:text-amber-300"
												>
													{m.routines_status_overdue({ days: String(r.daysOverdue) })}
												</Badge>
											{:else if r.status === 'DUE_TODAY'}
												<Badge
													variant="outline"
													class="border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
												>
													{r.isPulledEarly
														? m.routines_pulled_early()
														: m.routines_status_due_today()}
												</Badge>
											{:else if r.status === 'COMPLETED_TODAY'}
												<Badge variant="secondary" class="text-emerald-600 dark:text-emerald-400">
													{m.routines_status_completed_today()}
												</Badge>
											{:else if r.status === 'POSTPONED'}
												<Badge variant="outline" class="font-normal text-muted-foreground">
													{m.routines_postponed()} ({r.nextDueDate.slice(5)})
												</Badge>
											{:else}
												<Badge variant="outline" class="font-normal text-muted-foreground">
													{m.routines_status_upcoming({ days: String(r.daysUntilDue) })}
												</Badge>
											{/if}
										</Table.Cell>
										<Table.Cell class="text-right">
											<div class="flex items-center justify-end gap-0.5">
												<form
													method="POST"
													action="?/complete"
													use:enhance={() => {
														const routineId = r.id;
														const routineName = r.name;
														return async ({ result, update }) => {
															if (result.type === 'success') {
																toastWithUndo(
																	m.routines_completed_toast({ name: routineName }),
																	() => postJson(`/api/routines/${routineId}/undo`),
																	{
																		undoSuccessMessage: m.routines_undid_toast({
																			name: routineName
																		})
																	}
																);
															}
															await update();
														};
													}}
												>
													<input type="hidden" name="id" value={r.id} />
													<Button
														type="submit"
														variant="ghost"
														size="icon-sm"
														class="text-emerald-600 hover:text-emerald-700"
														title={m.routines_quick_complete()}
													>
														<Check class="size-4" />
													</Button>
												</form>

												<Button
													variant="ghost"
													size="icon-sm"
													onclick={() => onOpenTimer(r)}
													title={m.routines_timer()}
												>
													<Timer class="size-4" />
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
														{#if !r.isDueOrOverdue && r.status !== 'COMPLETED_TODAY'}
															<DropdownMenu.Item onclick={() => triggerRowAction('pullToToday', r)}>
																<CalendarPlus class="size-4" />
																{m.routines_pull_today()}
															</DropdownMenu.Item>
														{/if}
														{#if r.isDueOrOverdue}
															<DropdownMenu.Item onclick={() => triggerRowAction('postpone', r)}>
																<CalendarArrowUp class="size-4" />
																{m.routines_postpone_tomorrow()}
																<DropdownMenu.Shortcut>
																	<ShortcutHint id="routines.postpone" variant="menu" />
																</DropdownMenu.Shortcut>
															</DropdownMenu.Item>
															<DropdownMenu.Item
																onclick={() => {
																	postponeTarget = r;
																	postponeDialogDate = '';
																}}
															>
																<CalendarDays class="size-4" />
																{m.todos_postpone_date()}
															</DropdownMenu.Item>
															<DropdownMenu.Item onclick={() => triggerRowAction('skip', r)}>
																<FastForward class="size-4" />
																{m.routines_skip_occurrence()}
															</DropdownMenu.Item>
														{/if}
														{#if r.lastCompletedDate}
															<DropdownMenu.Item onclick={() => triggerRowAction('undo', r)}>
																<Undo2 class="size-4" />
																{m.routines_undo_last()}
															</DropdownMenu.Item>
														{/if}
														<DropdownMenu.Separator />
														<DropdownMenu.Item onclick={() => onEdit(r)}>
															<Pencil class="size-4" />
															{m.common_edit()}
															<DropdownMenu.Shortcut>
																<ShortcutHint id="workspace.edit" variant="menu" />
															</DropdownMenu.Shortcut>
														</DropdownMenu.Item>
														<DropdownMenu.Item variant="destructive" onclick={() => onDelete(r)}>
															<Trash2 class="size-4" />
															{m.common_delete()}
														</DropdownMenu.Item>
													</DropdownMenu.Content>
												</DropdownMenu.Root>
											</div>
										</Table.Cell>
									</Table.Row>
								{/snippet}
							</ContextMenu.Trigger>
							<ContextMenu.Content>
								<ContextMenu.Item onclick={() => triggerRowAction('complete', r)}>
									<Check class="size-4 text-emerald-600" />
									{m.routines_quick_complete()}
									<ContextMenu.Shortcut>
										<ShortcutHint id="routines.complete" variant="menu" />
									</ContextMenu.Shortcut>
								</ContextMenu.Item>
								<ContextMenu.Item onclick={() => onOpenTimer(r)}>
									<Timer class="size-4" />
									{m.routines_timer()}
									<ContextMenu.Shortcut>
										<ShortcutHint id="routines.openTimer" variant="menu" />
									</ContextMenu.Shortcut>
								</ContextMenu.Item>
								<ContextMenu.Item onclick={() => void routineTimer.startDirect(r, 'countdown')}>
									<Timer class="size-4 text-amber-500" />
									{m.timer_start_countdown()}
									<ContextMenu.Shortcut>
										<ShortcutHint id="workspace.countdown" variant="menu" />
									</ContextMenu.Shortcut>
								</ContextMenu.Item>
								<ContextMenu.Item onclick={() => goto(`/routines/${r.id}`)}>
									<ExternalLink class="size-4" />
									{m.common_open_details()}
									<ContextMenu.Shortcut>
										<ShortcutHint id="list.open" variant="menu" />
									</ContextMenu.Shortcut>
								</ContextMenu.Item>
								<ContextMenu.Separator />
								{#if !r.isDueOrOverdue && r.status !== 'COMPLETED_TODAY'}
									<ContextMenu.Item onclick={() => triggerRowAction('pullToToday', r)}>
										<CalendarPlus class="size-4" />
										{m.routines_pull_today()}
									</ContextMenu.Item>
								{/if}
								{#if r.isDueOrOverdue}
									<ContextMenu.Item onclick={() => triggerRowAction('postpone', r)}>
										<CalendarArrowUp class="size-4" />
										{m.routines_postpone_tomorrow()}
										<ContextMenu.Shortcut>
											<ShortcutHint id="routines.postpone" variant="menu" />
										</ContextMenu.Shortcut>
									</ContextMenu.Item>
									<ContextMenu.Item
										onclick={() => {
											postponeTarget = r;
											postponeDialogDate = '';
										}}
									>
										<CalendarDays class="size-4" />
										{m.todos_postpone_date()}
									</ContextMenu.Item>
									<ContextMenu.Item onclick={() => triggerRowAction('skip', r)}>
										<FastForward class="size-4" />
										{m.routines_skip_occurrence()}
									</ContextMenu.Item>
								{/if}
								{#if r.lastCompletedDate}
									<ContextMenu.Item onclick={() => triggerRowAction('undo', r)}>
										<Undo2 class="size-4" />
										{m.routines_undo_last()}
									</ContextMenu.Item>
								{/if}
								<ContextMenu.Separator />
								<ContextMenu.Item onclick={() => onEdit(r)}>
									<Pencil class="size-4" />
									{m.common_edit()}
									<ContextMenu.Shortcut>
										<ShortcutHint id="workspace.edit" variant="menu" />
									</ContextMenu.Shortcut>
								</ContextMenu.Item>
								<ContextMenu.Item variant="destructive" onclick={() => onDelete(r)}>
									<Trash2 class="size-4" />
									{m.common_delete()}
								</ContextMenu.Item>
							</ContextMenu.Content>
						</ContextMenu.Root>
					{/each}
				</Table.Body>
			</Table.Root>
		{/if}
	</div>
</div>

<DatePromptDialog
	open={postponeTarget !== null}
	title={m.routines_postpone_dialog_title({ name: postponeTarget?.name ?? '' })}
	description={m.routines_postpone_dialog_desc()}
	label={m.routines_next_due_date_label()}
	bind:value={postponeDialogDate}
	onSubmit={() => {
		if (postponeTarget && postponeDialogDate) {
			triggerRowAction('postpone', postponeTarget, postponeDialogDate);
		}
	}}
	onClose={() => (postponeTarget = null)}
/>
