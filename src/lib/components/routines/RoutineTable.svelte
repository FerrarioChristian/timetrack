<script lang="ts">
	import { enhance } from '$app/forms';
	import Check from '@lucide/svelte/icons/check';
	import Undo2 from '@lucide/svelte/icons/undo-2';
	import Timer from '@lucide/svelte/icons/timer';
	import Pencil from '@lucide/svelte/icons/pencil';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import Search from '@lucide/svelte/icons/search';
	import { toast } from 'svelte-sonner';
	import * as Card from '#lib/components/ui/card/index.js';
	import * as Table from '#lib/components/ui/table/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import type { RoutineView } from '#lib/server/services/routine.service.js';
	import * as m from '#lib/paraglide/messages.js';

	interface Props {
		routines: RoutineView[];
		onOpenTimer: (routine: RoutineView) => void;
		onEdit: (routine: RoutineView) => void;
		onDelete: (routine: RoutineView) => void;
	}

	let { routines, onOpenTimer, onEdit, onDelete }: Props = $props();
	let search = $state('');

	let filtered = $derived.by(() => {
		const q = search.trim().toLowerCase();
		if (!q) return routines;
		return routines.filter((r) =>
			`${r.name} ${r.sessionGroup} ${r.description ?? ''}`.toLowerCase().includes(q)
		);
	});
</script>

<div class="space-y-4">
	<div class="relative max-w-xs">
		<Search
			class="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
		/>
		<Input bind:value={search} placeholder={m.common_search()} class="pl-8" />
	</div>

	<Card.Root>
		{#if filtered.length === 0}
			<Card.Content class="py-12 text-center text-sm text-muted-foreground">
				{m.routines_empty_all()}
			</Card.Content>
		{:else}
			<Card.Content>
				<Table.Root>
					<Table.Header>
						<Table.Row>
							<Table.Head>Routine</Table.Head>
							<Table.Head class="hidden md:table-cell">{m.routines_session_group()}</Table.Head>
							<Table.Head class="hidden sm:table-cell">{m.routines_recurrence()}</Table.Head>
							<Table.Head class="text-right">Est.</Table.Head>
							<Table.Head>{m.common_status()}</Table.Head>
							<Table.Head class="w-44 text-right">{m.common_actions()}</Table.Head>
						</Table.Row>
					</Table.Header>
					<Table.Body>
						{#each filtered as r (r.id)}
							<Table.Row>
								<Table.Cell>
									<p class="font-medium">{r.name}</p>
									{#if r.checklistItems.length > 0}
										<p class="text-xs text-muted-foreground">
											{r.checklistItems.length} checklist steps
										</p>
									{/if}
								</Table.Cell>
								<Table.Cell class="hidden text-muted-foreground md:table-cell">
									{r.sessionGroup}
								</Table.Cell>
								<Table.Cell class="hidden text-muted-foreground sm:table-cell">
									{r.recurrenceLabel}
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
											{m.routines_status_due_today()}
										</Badge>
									{:else if r.status === 'COMPLETED_TODAY'}
										<Badge variant="secondary" class="text-emerald-600 dark:text-emerald-400">
											{m.routines_status_completed_today()}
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
												return async ({ result, update }) => {
													if (result.type === 'success') toast.success(`Completed: ${r.name}`);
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

										{#if r.lastCompletedDate}
											<form
												method="POST"
												action="?/undo"
												use:enhance={() => {
													return async ({ result, update }) => {
														if (result.type === 'success')
															toast.success(`Undid completion: ${r.name}`);
														await update();
													};
												}}
											>
												<input type="hidden" name="id" value={r.id} />
												<Button
													type="submit"
													variant="ghost"
													size="icon-sm"
													class="text-muted-foreground"
													title={m.routines_undo_last()}
												>
													<Undo2 class="size-4" />
												</Button>
											</form>
										{/if}

										<Button
											variant="ghost"
											size="icon-sm"
											class="text-muted-foreground"
											onclick={() => onEdit(r)}
											title={m.common_edit()}
										>
											<Pencil class="size-4" />
										</Button>

										<Button
											variant="ghost"
											size="icon-sm"
											class="text-muted-foreground hover:text-destructive"
											onclick={() => onDelete(r)}
											title={m.common_delete()}
										>
											<Trash2 class="size-4" />
										</Button>
									</div>
								</Table.Cell>
							</Table.Row>
						{/each}
					</Table.Body>
				</Table.Root>
			</Card.Content>
		{/if}
	</Card.Root>
</div>
