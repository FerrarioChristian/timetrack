<script lang="ts">
	import Moon from '@lucide/svelte/icons/moon';
	import Settings2 from '@lucide/svelte/icons/settings-2';
	import * as Card from '#lib/components/ui/card/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { formatDuration } from '#lib/utils/duration.js';
	import type { SleepSummary } from '#lib/server/services/sleep.service.js';
	import * as m from '#lib/paraglide/messages.js';

	interface Props {
		sleep: SleepSummary;
		sleepTargetMinutes: number;
		wakeTime: string;
		bedTime: string;
		onLogSleep: () => void;
		onEditSchedule: () => void;
	}

	let { sleep, sleepTargetMinutes, wakeTime, bedTime, onLogSleep, onEditSchedule }: Props =
		$props();

	let deltaMinutes = $derived(
		sleep.todayLog ? sleep.todayLog.durationMinutes - sleepTargetMinutes : null
	);
</script>

<Card.Root>
	<Card.Header class="flex flex-row items-center justify-between pb-2">
		<div class="flex items-center gap-2">
			<Moon class="size-4 text-indigo-500" />
			<Card.Title class="text-base">{m.sleep_title()}</Card.Title>
		</div>
		<Button variant="ghost" size="icon-sm" onclick={onEditSchedule} title={m.schedule_settings()}>
			<Settings2 class="size-4" />
		</Button>
	</Card.Header>

	<Card.Content class="space-y-3">
		{#if sleep.todayLog}
			<div class="flex items-baseline justify-between gap-2">
				<p class="font-mono text-2xl font-semibold tabular-nums">
					{formatDuration(sleep.todayLog.durationMinutes * 60)}
				</p>
				{#if deltaMinutes !== null}
					<Badge
						variant="outline"
						class="font-mono tabular-nums {deltaMinutes >= 0
							? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
							: 'border-amber-400/50 bg-amber-500/10 text-amber-700 dark:text-amber-300'}"
					>
						{deltaMinutes >= 0 ? '+' : ''}{deltaMinutes}m vs target
					</Badge>
				{/if}
			</div>

			<div class="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
				{#if sleep.todayLog.bedTimeLabel && sleep.todayLog.wakeTimeLabel}
					<span class="font-mono tabular-nums">
						{sleep.todayLog.bedTimeLabel} → {sleep.todayLog.wakeTimeLabel}
					</span>
				{/if}
				{#if sleep.todayLog.quality}
					<span>· Quality {sleep.todayLog.quality}/5</span>
				{/if}
			</div>
		{:else}
			<p class="text-sm text-muted-foreground">
				No sleep logged for today yet. Using default target ({formatDuration(
					sleepTargetMinutes * 60
				)}).
			</p>
		{/if}

		<div class="flex items-center justify-between border-t pt-2.5 text-xs text-muted-foreground">
			<span>
				{m.sleep_avg_7d()}:
				<strong class="font-mono text-foreground tabular-nums">
					{sleep.average7dMinutes ? formatDuration(sleep.average7dMinutes * 60) : '—'}
				</strong>
			</span>
			<span class="font-mono tabular-nums">{wakeTime}–{bedTime}</span>
		</div>

		<Button variant="outline" size="sm" class="w-full" onclick={onLogSleep}>
			{sleep.todayLog ? m.sleep_edit() : m.sleep_log()}
		</Button>
	</Card.Content>
</Card.Root>
