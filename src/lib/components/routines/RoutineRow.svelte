<script lang="ts">
	import { enhance } from '$app/forms';
	import Check from '@lucide/svelte/icons/check';
	import Timer from '@lucide/svelte/icons/timer';
	import Pencil from '@lucide/svelte/icons/pencil';
	import Clock from '@lucide/svelte/icons/clock';
	import Link2 from '@lucide/svelte/icons/link-2';
	import { toast } from 'svelte-sonner';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import type { RoutineView } from '#lib/server/services/routine.service.js';
	import * as m from '#lib/paraglide/messages.js';

	interface Props {
		routine: RoutineView;
		onOpenTimer: (routine: RoutineView) => void;
		onEdit: (routine: RoutineView) => void;
	}

	let { routine, onOpenTimer, onEdit }: Props = $props();
</script>

<div
	class="flex flex-wrap items-start justify-between gap-3 px-4 py-3 transition-colors hover:bg-muted/25"
>
	<div class="flex min-w-0 flex-1 items-start gap-3">
		<form
			method="POST"
			action="?/complete"
			use:enhance={() => {
				return async ({ result, update }) => {
					if (result.type === 'success') toast.success(`Completed: ${routine.name}`);
					await update();
				};
			}}
		>
			<input type="hidden" name="id" value={routine.id} />
			<Button
				type="submit"
				variant="outline"
				size="icon-sm"
				class="mt-0.5 size-7 rounded-full border-emerald-500/40 text-emerald-600 hover:bg-emerald-500 hover:text-white dark:text-emerald-400"
				aria-label={m.routines_quick_complete()}
			>
				<Check class="size-3.5" />
			</Button>
		</form>

		<div class="min-w-0 flex-1 space-y-1">
			<div class="flex flex-wrap items-center gap-2">
				<span class="font-medium tracking-tight">{routine.name}</span>
				{#if routine.status === 'OVERDUE'}
					<Badge
						variant="outline"
						class="h-5 border-amber-400/50 bg-amber-500/10 px-1.5 text-[11px] text-amber-700 dark:text-amber-300"
					>
						{m.routines_status_overdue({ days: String(routine.daysOverdue) })}
					</Badge>
				{:else if routine.status === 'DUE_TODAY'}
					<Badge
						variant="outline"
						class="h-5 border-emerald-500/40 bg-emerald-500/10 px-1.5 text-[11px] text-emerald-700 dark:text-emerald-300"
					>
						{m.routines_status_due_today()}
					</Badge>
				{/if}
			</div>

			{#if routine.description}
				<p class="text-sm text-muted-foreground">{routine.description}</p>
			{/if}

			{#if routine.checklistItems.length > 0}
				<div class="flex flex-wrap gap-1 pt-0.5">
					{#each routine.checklistItems as item (item.id)}
						<span class="rounded bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground">
							{item.label}
						</span>
					{/each}
				</div>
			{/if}

			<div class="flex flex-wrap items-center gap-3 pt-0.5 text-[11px] text-muted-foreground">
				<span class="inline-flex items-center gap-1 font-mono tabular-nums">
					<Clock class="size-3" />
					~{routine.estimatedMinutes}m
				</span>
				<span>{routine.recurrenceLabel}</span>
				{#if routine.activityName}
					<span class="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400">
						<Link2 class="size-3" />
						{routine.activityName}
					</span>
				{/if}
			</div>
		</div>
	</div>

	<div class="flex shrink-0 items-center gap-1">
		<Button variant="outline" size="sm" onclick={() => onOpenTimer(routine)}>
			<Timer class="size-3.5" />
			{m.routines_timer()}
		</Button>
		<Button
			variant="ghost"
			size="icon-sm"
			class="size-7 text-muted-foreground"
			onclick={() => onEdit(routine)}
			aria-label={m.common_edit()}
		>
			<Pencil class="size-3.5" />
		</Button>
	</div>
</div>
