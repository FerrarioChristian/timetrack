<script lang="ts">
	import CheckCircle2 from '@lucide/svelte/icons/check-circle-2';
	import Clock from '@lucide/svelte/icons/clock';
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import type { DashboardDueRoutine } from '#lib/server/services/stats.service.js';
	import * as m from '#lib/paraglide/messages.js';

	interface Props {
		routines: DashboardDueRoutine[];
	}

	let { routines }: Props = $props();
</script>

{#if routines.length === 0}
	<div class="flex flex-col items-center justify-center gap-2 py-10 text-center">
		<CheckCircle2 class="size-7 text-emerald-500" />
		<p class="text-sm font-medium">{m.dashboard_today_routines_empty()}</p>
	</div>
{:else}
	<div class="divide-y divide-border/60">
		{#each routines as r (r.id)}
			<div class="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
				<div class="min-w-0 flex-1">
					<p class="truncate text-sm font-medium">{r.name}</p>
					<p class="truncate text-xs text-muted-foreground">{r.sessionGroup}</p>
				</div>
				<div class="flex shrink-0 items-center gap-2">
					<span
						class="inline-flex items-center gap-1 font-mono text-xs text-muted-foreground tabular-nums"
					>
						<Clock class="size-3" />
						{r.estimatedMinutes}m
					</span>
					{#if r.status === 'OVERDUE'}
						<Badge
							variant="outline"
							class="h-5 border-amber-400/50 bg-amber-500/10 px-1.5 text-[11px] text-amber-700 dark:text-amber-300"
						>
							{m.routines_status_overdue({ days: String(r.daysOverdue) })}
						</Badge>
					{:else}
						<Badge
							variant="outline"
							class="h-5 border-emerald-500/40 bg-emerald-500/10 px-1.5 text-[11px] text-emerald-700 dark:text-emerald-300"
						>
							{m.routines_status_due_today()}
						</Badge>
					{/if}
				</div>
			</div>
		{/each}
	</div>

	<div class="pt-4">
		<Button href="/routines" variant="outline" size="sm" class="w-full">
			{m.dashboard_view_all_routines()}
			<ArrowRight class="size-3.5" />
		</Button>
	</div>
{/if}
