<script lang="ts">
	import { enhance } from '$app/forms';
	import Play from '@lucide/svelte/icons/play';
	import Square from '@lucide/svelte/icons/square';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import Save from '@lucide/svelte/icons/save';
	import { toast } from 'svelte-sonner';
	import * as Select from '#lib/components/ui/select/index.js';
	import * as Table from '#lib/components/ui/table/index.js';
	import * as AlertDialog from '#lib/components/ui/alert-dialog/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Checkbox } from '#lib/components/ui/checkbox/index.js';
	import { Progress } from '#lib/components/ui/progress/index.js';
	import { Separator } from '#lib/components/ui/separator/index.js';
	import {
		FOCUS_LEVELS,
		FOCUS_LEVEL_META,
		TIME_SLOTS,
		TIME_SLOT_META,
		getFocusMeta,
		type TimeSlot
	} from '#lib/utils/focus.js';
	import { formatDuration } from '#lib/utils/duration.js';
	import { addDays } from '#lib/utils/date.js';
	import { postJson, toastWithUndo } from '#lib/utils/toast.js';
	import { timerFlow } from '#lib/stores/timer-flow.svelte.js';
	import * as m from '#lib/paraglide/messages.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let todo = $derived(data.detail.todo);
	let sessions = $derived(data.detail.sessions);
	let isTrackingNow = $derived(data.detail.isTrackingNow);

	let title = $derived(todo.title);
	let notes = $derived(todo.notes ?? '');
	let estimatedMinutes = $derived(todo.estimatedMinutes ? String(todo.estimatedMinutes) : '');
	let plannedDate = $derived(todo.plannedDate ?? '');
	let timeSlot = $derived<TimeSlot>(todo.timeSlot);
	let preferredTime = $derived(todo.preferredTime ?? '');
	let focusLevelOverride = $derived<string>(todo.focusLevelOverride ?? '__inherit__');

	let saving = $state(false);
	let deleteOpen = $state(false);
	let toggleForm: HTMLFormElement | undefined = $state();

	let focus = $derived(getFocusMeta(todo.focusLevel));
	let inheritedMeta = $derived(getFocusMeta(todo.activityFocusLevel));

	let focusSelectLabel = $derived(
		focusLevelOverride === '__inherit__'
			? `Inherit (${inheritedMeta.label})`
			: getFocusMeta(focusLevelOverride).label
	);

	let progressPercent = $derived.by(() => {
		if (!todo.estimatedMinutes || todo.estimatedMinutes <= 0) return 0;
		return Math.min(100, Math.round((todo.trackedSeconds / (todo.estimatedMinutes * 60)) * 100));
	});

	function formatDateTime(iso: string): string {
		return new Intl.DateTimeFormat('en-GB', {
			day: '2-digit',
			month: 'short',
			hour: '2-digit',
			minute: '2-digit',
			hour12: false
		}).format(new Date(iso));
	}
</script>

<svelte:head>
	<title>{todo.title} · {todo.activityName} · {m.app_name()}</title>
</svelte:head>

<form
	bind:this={toggleForm}
	method="POST"
	action="?/toggle"
	class="hidden"
	use:enhance={() => {
		const wasDone = todo.status === 'DONE';
		const todoId = todo.id;
		const todoTitle = todo.title;
		return async ({ result, update }) => {
			if (result.type === 'success') {
				toastWithUndo(
					wasDone ? `Reopened "${todoTitle}"` : `Completed "${todoTitle}"`,
					() => postJson(`/api/todos/${todoId}/toggle`),
					{ undoSuccessMessage: wasDone ? `Marked "${todoTitle}" done` : `Reopened "${todoTitle}"` }
				);
			}
			await update();
		};
	}}
></form>

<div class="space-y-8">
	<div class="flex flex-wrap items-start justify-between gap-4">
		<div class="flex min-w-0 flex-1 items-start gap-3">
			<Checkbox
				checked={todo.status === 'DONE'}
				onCheckedChange={() => toggleForm?.requestSubmit()}
				class="mt-1.5"
			/>
			<div class="min-w-0 space-y-1.5">
				<div class="flex flex-wrap items-center gap-2">
					<h1
						class="text-2xl font-semibold tracking-tight {todo.status === 'DONE'
							? 'text-muted-foreground line-through'
							: ''}"
					>
						{todo.title}
					</h1>
					<Badge variant="outline" class="gap-1.5 font-normal {focus.badgeClass}">
						<span class="size-1.5 rounded-full {focus.dotClass}"></span>
						{focus.label}
					</Badge>
					{#if todo.status === 'DONE'}
						<Badge variant="secondary">Done</Badge>
					{/if}
				</div>
				<p class="text-sm text-muted-foreground">
					Part of
					<a
						href="/activities/{todo.activityId}"
						class="font-medium text-foreground hover:underline"
					>
						{todo.activityName}
					</a>
					{#if todo.categoryName}
						· {todo.categoryName}
					{/if}
				</p>
			</div>
		</div>

		<div class="flex shrink-0 items-center gap-2">
			{#if isTrackingNow}
				<Button
					variant="destructive"
					size="sm"
					disabled={timerFlow.busy}
					onclick={() => timerFlow.requestStopByActivityId(todo.activityId, todo.activityName)}
				>
					<Square class="size-3.5 fill-current" />
					{m.activities_stop()}
				</Button>
			{:else if todo.status !== 'DONE'}
				<Button
					size="sm"
					disabled={timerFlow.busy}
					onclick={() =>
						timerFlow.requestStart({
							activityId: todo.activityId,
							activityName: todo.activityName,
							focusLevel: todo.focusLevel,
							preselectedTodoId: todo.id
						})}
				>
					<Play class="size-3.5" />
					Start Timer
				</Button>
			{/if}

			<Button
				variant="ghost"
				size="icon-sm"
				class="text-muted-foreground hover:text-destructive"
				onclick={() => (deleteOpen = true)}
				aria-label={m.common_delete()}
			>
				<Trash2 class="size-4" />
			</Button>
		</div>
	</div>

	<div class="grid gap-8 lg:grid-cols-3">
		<!-- Left: Editable details & notes (clean borderless form layout) -->
		<form
			method="POST"
			action="?/update"
			use:enhance={() => {
				saving = true;
				return async ({ result, update }) => {
					saving = false;
					if (result.type === 'success') {
						toast('Todo saved');
					} else if (result.type === 'failure') {
						toast.error(String(result.data?.error ?? 'Could not save todo'));
					}
					await update({ reset: false });
				};
			}}
			class="space-y-5 lg:col-span-2"
		>
			<input type="hidden" name="timeSlot" value={timeSlot} />
			<input
				type="hidden"
				name="focusLevelOverride"
				value={focusLevelOverride === '__inherit__' ? '' : focusLevelOverride}
			/>

			<div class="space-y-1.5">
				<Label for="td-title">{m.common_title()}</Label>
				<Input id="td-title" name="title" required maxlength={180} bind:value={title} />
			</div>

			<div class="space-y-1.5">
				<Label for="td-notes">{m.common_notes()}</Label>
				<Textarea
					id="td-notes"
					name="notes"
					rows={6}
					maxlength={1000}
					bind:value={notes}
					placeholder="Write specs, checklist thoughts, links, or reminders for the next session..."
				/>
			</div>

			<div class="grid gap-4 sm:grid-cols-2">
				<div class="space-y-1.5">
					<Label for="td-est">Estimated Time (minutes)</Label>
					<Input
						id="td-est"
						name="estimatedMinutes"
						type="number"
						min={1}
						max={720}
						placeholder="e.g. 45"
						bind:value={estimatedMinutes}
					/>
				</div>

				<div class="space-y-1.5">
					<Label for="td-focus">{m.focus_level()}</Label>
					<Select.Root type="single" bind:value={focusLevelOverride}>
						<Select.Trigger id="td-focus" class="w-full">
							<span data-slot="select-value">{focusSelectLabel}</span>
						</Select.Trigger>
						<Select.Content>
							<Select.Item value="__inherit__" label={`Inherit (${inheritedMeta.label})`} />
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
				</div>
			</div>

			<div class="grid gap-4 sm:grid-cols-3">
				<div class="space-y-1.5">
					<Label for="td-date">Planned Date</Label>
					<Input id="td-date" name="plannedDate" type="date" bind:value={plannedDate} />
					<div class="flex items-center gap-1.5 text-xs text-muted-foreground">
						<button
							type="button"
							class="hover:text-foreground hover:underline"
							onclick={() => (plannedDate = data.todayStr)}
						>
							Today
						</button>
						<span>·</span>
						<button
							type="button"
							class="hover:text-foreground hover:underline"
							onclick={() => (plannedDate = addDays(data.todayStr, 1))}
						>
							Tomorrow
						</button>
						{#if plannedDate}
							<span>·</span>
							<button
								type="button"
								class="hover:text-foreground hover:underline"
								onclick={() => (plannedDate = '')}
							>
								Clear
							</button>
						{/if}
					</div>
				</div>

				<div class="space-y-1.5">
					<Label for="td-slot">{m.time_slot()}</Label>
					<Select.Root type="single" bind:value={timeSlot}>
						<Select.Trigger id="td-slot" class="w-full">
							<span data-slot="select-value">{TIME_SLOT_META[timeSlot].label}</span>
						</Select.Trigger>
						<Select.Content>
							{#each TIME_SLOTS as slot (slot)}
								<Select.Item value={slot} label={TIME_SLOT_META[slot].label} />
							{/each}
						</Select.Content>
					</Select.Root>
				</div>

				<div class="space-y-1.5">
					<Label for="td-time">{m.preferred_time()}</Label>
					<Input id="td-time" name="preferredTime" type="time" bind:value={preferredTime} />
				</div>
			</div>

			<div class="flex justify-end pt-2">
				<Button type="submit" disabled={saving}>
					<Save class="size-4" />
					{m.common_save()}
				</Button>
			</div>
		</form>

		<!-- Right: Tracked time progress -->
		<div class="space-y-6 lg:border-l lg:pl-6">
			<div class="space-y-3">
				<h2 class="text-sm font-semibold text-muted-foreground">Time Progress</h2>
				<div class="flex items-baseline justify-between">
					<p class="font-mono text-2xl font-semibold tabular-nums">
						{formatDuration(todo.trackedSeconds)}
					</p>
					{#if todo.estimatedMinutes}
						<span class="font-mono text-xs text-muted-foreground tabular-nums">
							of {formatDuration(todo.estimatedMinutes * 60)} ({progressPercent}%)
						</span>
					{/if}
				</div>
				{#if todo.estimatedMinutes}
					<Progress value={progressPercent} />
				{/if}
				<p class="text-xs text-muted-foreground">
					{sessions.length} session{sessions.length === 1 ? '' : 's'} linked to this todo
				</p>
			</div>

			<Separator />

			<div class="space-y-2 text-xs text-muted-foreground">
				<div class="flex justify-between">
					<span>Created</span>
					<span class="font-mono tabular-nums">{formatDateTime(todo.createdAt)}</span>
				</div>
				{#if todo.completedAt}
					<div class="flex justify-between">
						<span>Completed</span>
						<span class="font-mono tabular-nums">{formatDateTime(todo.completedAt)}</span>
					</div>
				{/if}
			</div>
		</div>
	</div>

	<Separator />

	<section class="space-y-3">
		<h2 class="text-base font-semibold tracking-tight">Linked Work Sessions</h2>
		{#if sessions.length === 0}
			<p class="py-8 text-center text-sm text-muted-foreground">
				No work sessions linked to this todo yet. Click "Start Timer" above to begin tracking.
			</p>
		{:else}
			<div class="rounded-2xl border">
				<Table.Root>
					<Table.Header>
						<Table.Row>
							<Table.Head>Start</Table.Head>
							<Table.Head>End</Table.Head>
							<Table.Head>Duration</Table.Head>
							<Table.Head class="hidden sm:table-cell">{m.common_notes()}</Table.Head>
						</Table.Row>
					</Table.Header>
					<Table.Body>
						{#each sessions as s (s.id)}
							<Table.Row>
								<Table.Cell class="font-mono tabular-nums">{formatDateTime(s.startAt)}</Table.Cell>
								<Table.Cell class="font-mono tabular-nums">
									{s.endAt ? formatDateTime(s.endAt) : 'Running'}
								</Table.Cell>
								<Table.Cell class="font-mono font-medium tabular-nums">
									{formatDuration(s.durationSeconds)}
								</Table.Cell>
								<Table.Cell class="hidden max-w-80 truncate text-muted-foreground sm:table-cell">
									{s.notes ?? '—'}
								</Table.Cell>
							</Table.Row>
						{/each}
					</Table.Body>
				</Table.Root>
			</div>
		{/if}
	</section>
</div>

<AlertDialog.Root bind:open={deleteOpen}>
	<AlertDialog.Content>
		<AlertDialog.Header>
			<AlertDialog.Title>Delete todo?</AlertDialog.Title>
			<AlertDialog.Description>
				This todo will be removed. Any tracked work sessions will remain on {todo.activityName}.
			</AlertDialog.Description>
		</AlertDialog.Header>
		<AlertDialog.Footer>
			<AlertDialog.Cancel>{m.common_cancel()}</AlertDialog.Cancel>
			<form method="POST" action="?/delete">
				<AlertDialog.Action type="submit" variant="destructive">
					{m.common_delete()}
				</AlertDialog.Action>
			</form>
		</AlertDialog.Footer>
	</AlertDialog.Content>
</AlertDialog.Root>
