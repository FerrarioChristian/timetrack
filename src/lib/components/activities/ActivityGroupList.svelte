<script lang="ts">
	import { enhance } from '$app/forms';
	import { goto, invalidateAll } from '$app/navigation';
	import Play from '@lucide/svelte/icons/play';
	import Square from '@lucide/svelte/icons/square';
	import Timer from '@lucide/svelte/icons/timer';
	import Star from '@lucide/svelte/icons/star';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import MoreHorizontal from '@lucide/svelte/icons/more-horizontal';
	import Pencil from '@lucide/svelte/icons/pencil';
	import ExternalLink from '@lucide/svelte/icons/external-link';
	import Archive from '@lucide/svelte/icons/archive';
	import ArchiveRestore from '@lucide/svelte/icons/archive-restore';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import ListTodo from '@lucide/svelte/icons/list-todo';
	import Hash from '@lucide/svelte/icons/hash';
	import { toast } from 'svelte-sonner';
	import * as Card from '#lib/components/ui/card/index.js';
	import * as Collapsible from '#lib/components/ui/collapsible/index.js';
	import * as Table from '#lib/components/ui/table/index.js';
	import * as DropdownMenu from '#lib/components/ui/dropdown-menu/index.js';
	import * as ContextMenu from '#lib/components/ui/context-menu/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import ShortcutHint from '#lib/components/shared/ShortcutHint.svelte';
	import { SHORTCUT_ROW_CLASS } from '#lib/stores/list-navigation.svelte.js';
	import { getCategoryColor } from '#lib/utils/colors.js';
	import { getFocusMeta } from '#lib/utils/focus.js';
	import { formatClock, formatDuration } from '#lib/utils/duration.js';
	import { pomodoro } from '#lib/stores/pomodoro.svelte.js';
	import { timerFlow } from '#lib/stores/timer-flow.svelte.js';
	import type { ActivitySummaryItem } from '#lib/server/services/activity.service.js';
	import * as m from '#lib/paraglide/messages.js';

	export interface ActivityCategoryGroup {
		key: string;
		name: string;
		color: string;
		weekSeconds: number;
		items: ActivitySummaryItem[];
	}

	interface Props {
		groups: ActivityCategoryGroup[];
		nowMs: number;
		selectedId?: string | null;
		onSelect?: (id: string) => void;
		onEdit: (activity: ActivitySummaryItem) => void;
		onDelete: (activity: ActivitySummaryItem) => void;
	}

	let { groups, nowMs, selectedId = null, onSelect, onEdit, onDelete }: Props = $props();

	let collapsedKeys = $state<Record<string, boolean>>({});
	let archiveForm: HTMLFormElement | undefined = $state();
	let archiveTargetId = $state('');
	let archiveAction = $state<'archive' | 'restore'>('archive');

	function toggleGroup(key: string) {
		collapsedKeys = { ...collapsedKeys, [key]: !collapsedKeys[key] };
	}

	function triggerArchive(activity: ActivitySummaryItem) {
		archiveTargetId = activity.id;
		archiveAction = activity.archivedAt ? 'restore' : 'archive';
		queueMicrotask(() => archiveForm?.requestSubmit());
	}

	async function toggleFavorite(activity: ActivitySummaryItem) {
		const res = await fetch(`/api/activities/${activity.id}/favorite`, { method: 'POST' });
		if (res.ok) {
			const data = await res.json().catch(() => ({}));
			toast(
				data.isFavorite
					? m.activities_pinned_toast({ name: activity.name })
					: m.activities_unpinned_toast({ name: activity.name })
			);
			await invalidateAll();
		} else {
			toast.error(m.activities_favorite_error());
		}
	}

	function liveElapsed(startIso: string | null): number {
		if (!startIso) return 0;
		return Math.max(0, Math.floor((nowMs - new Date(startIso).getTime()) / 1000));
	}
</script>

<form
	bind:this={archiveForm}
	method="POST"
	action={`?/${archiveAction}`}
	class="hidden"
	use:enhance={() => {
		const isRestoring = archiveAction === 'restore';
		return async ({ result, update }) => {
			if (result.type === 'success') {
				toast.success(isRestoring ? m.activities_restored_toast() : m.activities_archived_toast());
			}
			await update();
		};
	}}
>
	<input type="hidden" name="id" value={archiveTargetId} />
</form>

<div class="space-y-4">
	{#each groups as group (group.key)}
		{@const color = getCategoryColor(group.color)}
		{@const isOpen = !collapsedKeys[group.key]}
		<Card.Root class="gap-0 py-0">
			<Collapsible.Root open={isOpen} onOpenChange={() => toggleGroup(group.key)}>
				<Collapsible.Trigger
					class="flex w-full items-center justify-between gap-3 px-5 py-3.5 text-left transition-colors hover:bg-muted/30"
				>
					<div class="flex min-w-0 items-center gap-2.5">
						<ChevronDown
							class="size-4 shrink-0 text-muted-foreground transition-transform {isOpen
								? ''
								: '-rotate-90'}"
						/>
						<span class="size-2.5 shrink-0 rounded-full {color.dotClass}"></span>
						<span class="truncate text-sm font-semibold">{group.name}</span>
						<Badge variant="secondary" class="font-mono tabular-nums">
							{group.items.length}
						</Badge>
					</div>

					<span class="font-mono text-xs text-muted-foreground tabular-nums">
						{m.activities_group_week_total({ duration: formatDuration(group.weekSeconds) })}
					</span>
				</Collapsible.Trigger>

				<Collapsible.Content>
					<Card.Content class="p-2">
						<Table.Root>
							<Table.Header>
								<Table.Row>
									<Table.Head>{m.activities_col_activity()}</Table.Head>
									<Table.Head class="hidden md:table-cell">{m.focus_level()}</Table.Head>
									<Table.Head class="hidden sm:table-cell">{m.activities_col_todos()}</Table.Head>
									<Table.Head class="text-right">{m.activities_total_week()}</Table.Head>
									<Table.Head class="hidden text-right lg:table-cell">
										{m.activities_total_all()}
									</Table.Head>
									<Table.Head class="w-40 text-right">{m.common_actions()}</Table.Head>
								</Table.Row>
							</Table.Header>
							<Table.Body>
								{#each group.items as activity (activity.id)}
									{@const focus = getFocusMeta(activity.focusLevel)}
									{@const isRunning = activity.activeSessionStartAt !== null}
									<ContextMenu.Root>
										<ContextMenu.Trigger>
											{#snippet child({ props })}
												<Table.Row
													{...props}
													data-shortcut-row={activity.id}
													data-selected={selectedId === activity.id ? 'true' : undefined}
													onclick={() => onSelect?.(activity.id)}
													class="{activity.archivedAt ? 'opacity-60' : ''} {SHORTCUT_ROW_CLASS}"
												>
													<Table.Cell>
														<div class="flex items-center gap-2">
															<span
																class="size-2 shrink-0 rounded-full {focus.dotClass}"
																title={focus.label}
															></span>
															<div class="min-w-0">
																<div class="flex items-center gap-1.5">
																	<a
																		href="/activities/{activity.id}"
																		class="block truncate font-medium hover:underline"
																	>
																		{activity.name}
																	</a>
																	{#if activity.isFavorite}
																		<Star
																			class="size-3.5 shrink-0 fill-amber-400 text-amber-400"
																			aria-label={m.activities_favorite_aria()}
																		/>
																	{/if}
																</div>
																{#if isRunning}
																	<p
																		class="font-mono text-xs font-medium text-emerald-600 tabular-nums dark:text-emerald-400"
																	>
																		● {formatClock(liveElapsed(activity.activeSessionStartAt))}
																		{#if activity.activeTodoTitle}
																			· {activity.activeTodoTitle}
																		{/if}
																	</p>
																{:else if activity.description}
																	<p class="max-w-md truncate text-xs text-muted-foreground">
																		{activity.description}
																	</p>
																{/if}
																{#if activity.tags.length > 0}
																	<div class="mt-1 flex flex-wrap gap-1">
																		{#each activity.tags as tag (tag.id)}
																			<span
																				class="inline-flex items-center gap-0.5 text-xs text-muted-foreground"
																			>
																				<Hash class="size-2.5 opacity-70" />{tag.name}
																			</span>
																		{/each}
																	</div>
																{/if}
															</div>
														</div>
													</Table.Cell>

													<Table.Cell class="hidden md:table-cell">
														<Badge variant="outline" class="gap-1.5 font-normal {focus.badgeClass}">
															<span class="size-1.5 rounded-full {focus.dotClass}"></span>
															{focus.label}
														</Badge>
													</Table.Cell>

													<Table.Cell class="hidden sm:table-cell">
														{#if activity.openTodoCount > 0}
															<a href="/activities/{activity.id}#todos">
																<Badge variant="secondary" class="gap-1 font-mono tabular-nums">
																	<ListTodo class="size-3" />
																	{activity.openTodoCount}
																</Badge>
															</a>
														{:else}
															<span class="text-xs text-muted-foreground">—</span>
														{/if}
													</Table.Cell>

													<Table.Cell class="text-right font-mono tabular-nums">
														{formatDuration(activity.weekSeconds)}
													</Table.Cell>

													<Table.Cell
														class="hidden text-right font-mono text-muted-foreground tabular-nums lg:table-cell"
													>
														{formatDuration(activity.totalSeconds)}
													</Table.Cell>

													<Table.Cell class="text-right">
														<div class="flex items-center justify-end gap-1">
															{#if !activity.archivedAt}
																{#if isRunning}
																	<Button
																		variant="destructive"
																		size="xs"
																		disabled={timerFlow.busy}
																		onclick={() =>
																			timerFlow.requestStopByActivityId(activity.id, activity.name)}
																	>
																		<Square class="size-3 fill-current" />
																		{m.activities_stop()}
																	</Button>
																{:else}
																	<Button
																		variant="outline"
																		size="xs"
																		disabled={timerFlow.busy}
																		onclick={() =>
																			timerFlow.requestStart({
																				activityId: activity.id,
																				activityName: activity.name,
																				focusLevel: activity.focusLevel,
																				openTodos: activity.openTodos
																			})}
																	>
																		<Play class="size-3" />
																		{m.activities_start()}
																	</Button>
																{/if}

																<Button
																	variant="ghost"
																	size="icon-sm"
																	onclick={() =>
																		pomodoro.openForActivity(activity.id, activity.name, {
																			focusLevel: activity.focusLevel,
																			openTodos: activity.openTodos
																		})}
																	title={m.activities_pomodoro()}
																>
																	<Timer class="size-4 text-amber-500" />
																</Button>
															{/if}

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
																	<DropdownMenu.Item onclick={() => toggleFavorite(activity)}>
																		<Star
																			class="size-4 {activity.isFavorite
																				? 'fill-amber-400 text-amber-400'
																				: ''}"
																		/>
																		{activity.isFavorite
																			? m.today_unpin_quick_start()
																			: m.today_pin_quick_start()}
																		<DropdownMenu.Shortcut>
																			<ShortcutHint id="activities.favorite" variant="menu" />
																		</DropdownMenu.Shortcut>
																	</DropdownMenu.Item>
																	<DropdownMenu.Item onclick={() => onEdit(activity)}>
																		<Pencil class="size-4" />
																		{m.common_edit()}
																		<DropdownMenu.Shortcut>
																			<ShortcutHint id="workspace.edit" variant="menu" />
																		</DropdownMenu.Shortcut>
																	</DropdownMenu.Item>
																	<DropdownMenu.Item onclick={() => triggerArchive(activity)}>
																		{#if activity.archivedAt}
																			<ArchiveRestore class="size-4" />
																			{m.common_restore()}
																		{:else}
																			<Archive class="size-4" />
																			{m.common_archive()}
																		{/if}
																	</DropdownMenu.Item>
																	<DropdownMenu.Separator />
																	<DropdownMenu.Item
																		variant="destructive"
																		onclick={() => onDelete(activity)}
																	>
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
											{#if !activity.archivedAt}
												{#if isRunning}
													<ContextMenu.Item
														onclick={() =>
															timerFlow.requestStopByActivityId(activity.id, activity.name)}
													>
														<Square class="size-4 fill-current text-destructive" />
														{m.activities_stop()}
														<ContextMenu.Shortcut>
															<ShortcutHint id="workspace.timer" variant="menu" />
														</ContextMenu.Shortcut>
													</ContextMenu.Item>
												{:else}
													<ContextMenu.Item
														onclick={() =>
															timerFlow.requestStart({
																activityId: activity.id,
																activityName: activity.name,
																focusLevel: activity.focusLevel,
																openTodos: activity.openTodos
															})}
													>
														<Play class="size-4" />
														{m.activities_start()}
														<ContextMenu.Shortcut>
															<ShortcutHint id="workspace.timer" variant="menu" />
														</ContextMenu.Shortcut>
													</ContextMenu.Item>
												{/if}
												<ContextMenu.Item
													onclick={() =>
														pomodoro.openForActivity(activity.id, activity.name, {
															focusLevel: activity.focusLevel,
															openTodos: activity.openTodos
														})}
												>
													<Timer class="size-4 text-amber-500" />
													{m.activities_pomodoro()}
													<ContextMenu.Shortcut>
														<ShortcutHint id="workspace.countdown" variant="menu" />
													</ContextMenu.Shortcut>
												</ContextMenu.Item>
											{/if}
											<ContextMenu.Item onclick={() => goto(`/activities/${activity.id}`)}>
												<ExternalLink class="size-4" />
												{m.common_open_details()}
												<ContextMenu.Shortcut>
													<ShortcutHint id="list.open" variant="menu" />
												</ContextMenu.Shortcut>
											</ContextMenu.Item>
											<ContextMenu.Separator />
											<ContextMenu.Item onclick={() => toggleFavorite(activity)}>
												<Star
													class="size-4 {activity.isFavorite
														? 'fill-amber-400 text-amber-400'
														: ''}"
												/>
												{activity.isFavorite
													? m.today_unpin_quick_start()
													: m.today_pin_quick_start()}
												<ContextMenu.Shortcut>
													<ShortcutHint id="activities.favorite" variant="menu" />
												</ContextMenu.Shortcut>
											</ContextMenu.Item>
											<ContextMenu.Item onclick={() => onEdit(activity)}>
												<Pencil class="size-4" />
												{m.common_edit()}
												<ContextMenu.Shortcut>
													<ShortcutHint id="workspace.edit" variant="menu" />
												</ContextMenu.Shortcut>
											</ContextMenu.Item>
											<ContextMenu.Item onclick={() => triggerArchive(activity)}>
												{#if activity.archivedAt}
													<ArchiveRestore class="size-4" />
													{m.common_restore()}
												{:else}
													<Archive class="size-4" />
													{m.common_archive()}
												{/if}
											</ContextMenu.Item>
											<ContextMenu.Separator />
											<ContextMenu.Item variant="destructive" onclick={() => onDelete(activity)}>
												<Trash2 class="size-4" />
												{m.common_delete()}
											</ContextMenu.Item>
										</ContextMenu.Content>
									</ContextMenu.Root>
								{/each}
							</Table.Body>
						</Table.Root>
					</Card.Content>
				</Collapsible.Content>
			</Collapsible.Root>
		</Card.Root>
	{/each}
</div>
