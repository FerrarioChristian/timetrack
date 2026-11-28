<script lang="ts">
	import { enhance } from '$app/forms';
	import Plus from '@lucide/svelte/icons/plus';
	import Check from '@lucide/svelte/icons/check';
	import Pencil from '@lucide/svelte/icons/pencil';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import Clock from '@lucide/svelte/icons/clock';
	import Moon from '@lucide/svelte/icons/moon';
	import { toast } from 'svelte-sonner';
	import * as Sheet from '#lib/components/ui/sheet/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Checkbox } from '#lib/components/ui/checkbox/index.js';
	import { Separator } from '#lib/components/ui/separator/index.js';
	import { formatDuration, formatMinutes } from '#lib/utils/duration.js';
	import { getCategoryColor } from '#lib/utils/colors.js';
	import { getFocusMeta } from '#lib/utils/focus.js';
	import { parseDateString } from '#lib/utils/date.js';
	import { postJson, toastWithUndo } from '#lib/utils/toast.js';
	import type {
		CalendarDayView,
		CalendarPlanEventView,
		CalendarWorkTargetView
	} from '#lib/server/services/calendar.service.js';
	import * as m from '#lib/paraglide/messages.js';

	interface Props {
		open: boolean;
		day: CalendarDayView | null;
		onAddPlan: (dateStr: string) => void;
		onEditWorkTarget: (item: CalendarWorkTargetView) => void;
		onEditEvent: (item: CalendarPlanEventView) => void;
	}

	let { open = $bindable(), day, onAddPlan, onEditWorkTarget, onEditEvent }: Props = $props();

	let formattedDate = $derived.by(() => {
		if (!day) return '';
		return new Intl.DateTimeFormat('en-US', {
			weekday: 'long',
			month: 'long',
			day: 'numeric',
			year: 'numeric',
			timeZone: 'UTC'
		}).format(parseDateString(day.date));
	});

	let toggleTodoForm: HTMLFormElement | undefined = $state();
	let toggleTodoId = $state('');
	let toggleTodoTitle = $state('');
	let toggleTodoWasDone = $state(false);

	function triggerToggleTodo(todo: { id: string; title: string; status: string }) {
		toggleTodoId = todo.id;
		toggleTodoTitle = todo.title;
		toggleTodoWasDone = todo.status === 'DONE';
		queueMicrotask(() => toggleTodoForm?.requestSubmit());
	}
</script>

<form
	bind:this={toggleTodoForm}
	method="POST"
	action="?/toggleTodo"
	class="hidden"
	use:enhance={() => {
		const id = toggleTodoId;
		const title = toggleTodoTitle;
		const wasDone = toggleTodoWasDone;
		return async ({ result, update }) => {
			if (result.type === 'success') {
				toastWithUndo(
					wasDone ? `Reopened "${title}"` : `Completed "${title}"`,
					() => postJson(`/api/todos/${id}/toggle`),
					{ undoSuccessMessage: wasDone ? `Marked "${title}" done again` : `Reopened "${title}"` }
				);
			}
			await update();
		};
	}}
>
	<input type="hidden" name="todoId" value={toggleTodoId} />
</form>

<Sheet.Root bind:open>
	<Sheet.Content side="right" class="flex w-full flex-col overflow-y-auto sm:max-w-lg">
		{#if day}
			<Sheet.Header class="border-b pr-14">
				<div class="flex items-start justify-between gap-3">
					<div class="min-w-0 space-y-1">
						<Sheet.Title class="text-lg">{formattedDate}</Sheet.Title>
						<div class="flex flex-wrap items-center gap-2">
							<Sheet.Description class="font-mono text-xs">{day.date}</Sheet.Description>
							{#if day.sleepMinutes}
								<Badge variant="outline" class="gap-1 font-mono font-normal tabular-nums">
									<Moon class="size-3 text-indigo-500" />
									{formatDuration(day.sleepMinutes * 60)}
								</Badge>
							{/if}
						</div>
					</div>
					<Button size="sm" class="shrink-0" onclick={() => onAddPlan(day.date)}>
						<Plus class="size-4" />
						{m.common_add()}
					</Button>
				</div>
			</Sheet.Header>

			<div class="flex-1 space-y-6 px-6 py-5">
				<!-- Section 1: Work & Study -->
				<section class="space-y-3">
					<div class="flex items-center justify-between gap-2">
						<h3 class="flex items-center gap-2 text-sm font-semibold">
							<span class="size-2.5 rounded-full bg-blue-500"></span>
							{m.calendar_section_work()}
						</h3>
						{#if day.targetMinutes > 0 || day.trackedSeconds > 0}
							<span class="font-mono text-sm text-muted-foreground tabular-nums">
								{formatDuration(day.trackedSeconds, { showSeconds: false })}
								{#if day.targetMinutes > 0}
									/ {formatMinutes(day.targetMinutes)} ({day.workProgressPercent}%)
								{/if}
							</span>
						{/if}
					</div>

					{#if day.targetMinutes > 0}
						<div class="h-2 w-full overflow-hidden rounded-full bg-blue-500/15">
							<div
								class="h-full rounded-full bg-blue-500 transition-all"
								style="width: {day.workProgressPercent}%"
							></div>
						</div>
					{/if}

					{#if day.workTargets.length === 0 && day.plannedTodos.length === 0 && day.trackedSessions.length === 0}
						<p class="text-sm text-muted-foreground">{m.calendar_empty_work()}</p>
					{:else}
						{#if day.plannedTodos.length > 0}
							<div class="space-y-2">
								<p class="text-xs font-medium text-muted-foreground">Planned Project Todos</p>
								{#each day.plannedTodos as todo (todo.id)}
									{@const focus = getFocusMeta(todo.focusLevel)}
									<div
										class="flex items-start justify-between gap-2 rounded-xl border px-3.5 py-2.5"
									>
										<div class="flex min-w-0 flex-1 items-start gap-2.5">
											<Checkbox
												checked={todo.status === 'DONE'}
												onCheckedChange={() => triggerToggleTodo(todo)}
												class="mt-0.5"
											/>
											<div class="min-w-0 flex-1 space-y-0.5">
												<div class="flex flex-wrap items-center gap-1.5">
													<span class="size-2 shrink-0 rounded-full {focus.dotClass}"></span>
													<a
														href="/activities/{todo.activityId}/todos/{todo.id}"
														class="text-sm font-medium hover:underline {todo.status === 'DONE'
															? 'text-muted-foreground line-through'
															: ''}"
													>
														{todo.title}
													</a>
												</div>
												<a
													href="/activities/{todo.activityId}"
													class="block truncate text-xs text-muted-foreground hover:underline"
												>
													{todo.activityName}
													{#if todo.estimatedMinutes}
														· ~{todo.estimatedMinutes}m
													{/if}
												</a>
											</div>
										</div>
									</div>
								{/each}
							</div>
						{/if}
						{#if day.workTargets.length > 0}
							<div class="space-y-2">
								{#each day.workTargets as wt (wt.id)}
									<div
										class="flex items-start justify-between gap-2 rounded-xl border border-blue-500/20 bg-blue-500/5 p-3.5"
									>
										<div class="min-w-0 flex-1 space-y-1">
											<div class="flex flex-wrap items-center gap-2">
												{#if wt.startTime}
													<span class="font-mono text-xs text-muted-foreground tabular-nums">
														{wt.startTime}
													</span>
												{/if}
												<span class="text-sm font-medium">{wt.title}</span>
												<Badge variant="outline" class="font-mono tabular-nums">
													{formatMinutes(wt.plannedMinutes)}
												</Badge>
											</div>
											{#if wt.activityName && wt.activityName !== wt.title}
												<p class="text-sm text-blue-600 dark:text-blue-400">{wt.activityName}</p>
											{/if}
											{#if wt.notes}
												<p class="text-sm text-muted-foreground">{wt.notes}</p>
											{/if}
										</div>

										<div class="flex items-center gap-0.5">
											<Button
												variant="ghost"
												size="icon-sm"
												class="text-muted-foreground"
												onclick={() => onEditWorkTarget(wt)}
											>
												<Pencil class="size-4" />
											</Button>
											<form
												method="POST"
												action="?/deletePlanItem"
												use:enhance={() => {
													return async ({ result, update }) => {
														if (result.type === 'success') toast.success('Activity block removed');
														await update();
													};
												}}
											>
												<input type="hidden" name="id" value={wt.id} />
												<Button
													type="submit"
													variant="ghost"
													size="icon-sm"
													class="text-muted-foreground hover:text-destructive"
												>
													<Trash2 class="size-4" />
												</Button>
											</form>
										</div>
									</div>
								{/each}
							</div>
						{/if}

						{#if day.trackedSessions.length > 0}
							<div class="space-y-2">
								<p class="text-xs font-medium text-muted-foreground">Tracked Sessions</p>
								{#each day.trackedSessions as s (s.id)}
									{@const token = getCategoryColor(s.categoryColor)}
									{#if s.activityId}
										<a
											href="/activities/{s.activityId}"
											class="flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-sm transition-colors hover:bg-muted/35"
										>
											<div class="flex min-w-0 items-center gap-2">
												<span class="size-2 shrink-0 rounded-full {token.dotClass}"></span>
												<span class="truncate font-medium">{s.activityName}</span>
												<span class="font-mono text-xs text-muted-foreground">
													{s.startTimeLabel}
												</span>
											</div>
											<span class="shrink-0 font-mono font-medium tabular-nums">
												{formatDuration(s.durationSeconds)}
											</span>
										</a>
									{:else}
										<div
											class="flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-sm"
										>
											<div class="flex min-w-0 items-center gap-2">
												<span class="size-2 shrink-0 rounded-full {token.dotClass}"></span>
												<span class="truncate font-medium">{s.activityName}</span>
												<span class="font-mono text-xs text-muted-foreground">
													{s.startTimeLabel}
												</span>
											</div>
											<span class="shrink-0 font-mono font-medium tabular-nums">
												{formatDuration(s.durationSeconds)}
											</span>
										</div>
									{/if}
								{/each}
							</div>
						{/if}
					{/if}
				</section>

				<Separator />

				<!-- Section 2: Cyclic Routines -->
				<section class="space-y-3">
					<h3 class="flex items-center gap-2 text-sm font-semibold">
						<span class="size-2.5 rounded-full bg-emerald-500"></span>
						{m.calendar_section_routines()}
					</h3>

					{#if day.routines.length === 0}
						<p class="text-sm text-muted-foreground">{m.calendar_empty_routines()}</p>
					{:else}
						<div class="space-y-2">
							{#each day.routines as r (r.routineId + r.status)}
								<div class="flex items-center justify-between gap-2 rounded-xl border px-3.5 py-3">
									<div class="min-w-0 flex-1 space-y-1">
										<a
											href="/routines/{r.routineId}"
											class="block truncate text-sm font-medium hover:underline {r.status ===
											'COMPLETED'
												? 'text-muted-foreground line-through'
												: ''}"
										>
											{r.name}
										</a>
										<div class="flex items-center gap-2 text-xs text-muted-foreground">
											<span>{r.sessionGroup}</span>
											<span class="inline-flex items-center gap-1 font-mono">
												<Clock class="size-3.5" />
												{r.actualDurationSeconds
													? formatDuration(r.actualDurationSeconds)
													: `~${r.estimatedMinutes}m`}
											</span>
										</div>
									</div>

									<div class="flex shrink-0 items-center gap-2">
										{#if r.status === 'COMPLETED'}
											<Badge variant="secondary" class="text-emerald-600 dark:text-emerald-400">
												Done
											</Badge>
										{:else}
											{#if r.status === 'OVERDUE'}
												<Badge
													variant="outline"
													class="border-amber-400/50 bg-amber-500/10 text-amber-700 dark:text-amber-300"
												>
													Overdue
												</Badge>
											{:else if r.status === 'PROJECTED_FUTURE'}
												<Badge variant="outline" class="text-muted-foreground">
													{m.calendar_routine_projected()}
												</Badge>
											{/if}

											<form
												method="POST"
												action="?/completeRoutine"
												use:enhance={() => {
													const routineId = r.routineId;
													const routineName = r.name;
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
												<input type="hidden" name="routineId" value={r.routineId} />
												<Button type="submit" size="sm" variant="outline">
													<Check class="size-3.5" />
													{r.status === 'PROJECTED_FUTURE'
														? m.calendar_routine_advance()
														: m.calendar_routine_complete()}
												</Button>
											</form>
										{/if}
									</div>
								</div>
							{/each}
						</div>
					{/if}
				</section>

				<Separator />

				<!-- Section 3: Plans & Personal Events -->
				<section class="space-y-3">
					<h3 class="flex items-center gap-2 text-sm font-semibold">
						<span class="size-2.5 rounded-full bg-violet-500"></span>
						{m.calendar_section_plans()}
					</h3>

					{#if day.events.length === 0}
						<p class="text-sm text-muted-foreground">{m.calendar_empty_plans()}</p>
					{:else}
						<div class="space-y-2">
							{#each day.events as ev (ev.id)}
								<div class="flex items-start justify-between gap-2 rounded-xl border px-3.5 py-3">
									<div class="flex min-w-0 flex-1 items-start gap-3">
										<form
											method="POST"
											action="?/togglePlanItem"
											use:enhance={() => {
												const planId = ev.id;
												const planTitle = ev.title;
												const wasDone = ev.completed;
												return async ({ result, update }) => {
													if (result.type === 'success') {
														toastWithUndo(
															wasDone ? `Reopened "${planTitle}"` : `Completed "${planTitle}"`,
															() => postJson(`/api/plan-items/${planId}/toggle`),
															{
																undoSuccessMessage: wasDone
																	? `Marked "${planTitle}" done again`
																	: `Reopened "${planTitle}"`
															}
														);
													}
													await update();
												};
											}}
										>
											<input type="hidden" name="id" value={ev.id} />
											<button
												type="submit"
												aria-label="Toggle completed"
												class="mt-0.5 flex size-5 items-center justify-center rounded-md border transition-colors {ev.completed
													? 'border-violet-600 bg-violet-600 text-white'
													: 'border-input hover:border-foreground'}"
											>
												{#if ev.completed}
													<Check class="size-3.5" />
												{/if}
											</button>
										</form>

										<div class="min-w-0 flex-1 space-y-1">
											<div class="flex flex-wrap items-center gap-2">
												{#if ev.startTime}
													<span class="font-mono text-xs text-muted-foreground">
														{ev.startTime}
													</span>
												{/if}
												<span
													class="text-sm font-medium {ev.completed
														? 'text-muted-foreground line-through'
														: ''}"
												>
													{ev.title}
												</span>
												{#if ev.plannedMinutes}
													<Badge variant="outline" class="font-mono font-normal tabular-nums">
														{formatMinutes(ev.plannedMinutes)}
													</Badge>
												{/if}
												{#if ev.categoryName}
													{@const evCat = getCategoryColor(ev.categoryColor)}
													<Badge variant="outline" class="font-normal {evCat.badgeClass}">
														{ev.categoryName}
													</Badge>
												{/if}
												<Badge variant="outline" class="font-normal">Event</Badge>
											</div>
											{#if ev.notes}
												<p class="text-sm text-muted-foreground">{ev.notes}</p>
											{/if}
										</div>
									</div>

									<div class="flex shrink-0 items-center gap-0.5">
										<Button
											variant="ghost"
											size="icon-sm"
											class="text-muted-foreground"
											onclick={() => onEditEvent(ev)}
										>
											<Pencil class="size-4" />
										</Button>
										<form
											method="POST"
											action="?/deletePlanItem"
											use:enhance={() => {
												return async ({ result, update }) => {
													if (result.type === 'success') toast.success('Item deleted');
													await update();
												};
											}}
										>
											<input type="hidden" name="id" value={ev.id} />
											<Button
												type="submit"
												variant="ghost"
												size="icon-sm"
												class="text-muted-foreground hover:text-destructive"
											>
												<Trash2 class="size-4" />
											</Button>
										</form>
									</div>
								</div>
							{/each}
						</div>
					{/if}
				</section>
			</div>
		{/if}
	</Sheet.Content>
</Sheet.Root>
