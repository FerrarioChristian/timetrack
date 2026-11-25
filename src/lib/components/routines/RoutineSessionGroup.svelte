<script lang="ts">
	import Play from '@lucide/svelte/icons/play';
	import Clock from '@lucide/svelte/icons/clock';
	import * as Card from '#lib/components/ui/card/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import RoutineRow from './RoutineRow.svelte';
	import type { RoutineSessionSummary, RoutineView } from '#lib/server/services/routine.service.js';
	import * as m from '#lib/paraglide/messages.js';

	interface Props {
		summary: RoutineSessionSummary;
		onStartSession: (summary: RoutineSessionSummary) => void;
		onOpenTimer: (routine: RoutineView) => void;
		onEdit: (routine: RoutineView) => void;
	}

	let { summary, onStartSession, onOpenTimer, onEdit }: Props = $props();
</script>

<Card.Root class="overflow-hidden border-border/80 shadow-none">
	<Card.Header
		class="flex flex-row flex-wrap items-center justify-between gap-3 border-b border-border/60 bg-muted/25 py-3"
	>
		<div class="flex flex-wrap items-center gap-2">
			<Card.Title class="text-sm font-semibold">{summary.sessionGroup}</Card.Title>
			<Badge variant="secondary" class="h-5 font-mono text-[11px] tabular-nums">
				{summary.dueTasks} due
			</Badge>
			<span
				class="inline-flex items-center gap-1 font-mono text-xs text-muted-foreground tabular-nums"
			>
				<Clock class="size-3" />
				~{summary.totalEstimatedMinutesDue}m
			</span>
		</div>

		<Button
			size="xs"
			class="bg-emerald-600 text-white hover:bg-emerald-700"
			onclick={() => onStartSession(summary)}
		>
			<Play class="size-3 fill-current" />
			{m.routines_start_session()}
		</Button>
	</Card.Header>

	<Card.Content class="divide-y divide-border/60 p-0">
		{#each summary.dueRoutines as routine (routine.id)}
			<RoutineRow {routine} {onOpenTimer} {onEdit} />
		{/each}
	</Card.Content>
</Card.Root>
