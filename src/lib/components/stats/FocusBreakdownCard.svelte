<script lang="ts">
	import * as Card from '#lib/components/ui/card/index.js';
	import { formatDuration } from '#lib/utils/duration.js';
	import { FOCUS_LEVEL_META } from '#lib/utils/focus.js';
	import type { FocusBreakdownItem } from '#lib/server/services/analytics.service.js';
	import * as m from '#lib/paraglide/messages.js';

	interface Props {
		breakdown: FocusBreakdownItem[];
	}

	let { breakdown }: Props = $props();
	let hasData = $derived(breakdown.some((b) => b.seconds > 0));
</script>

<Card.Root>
	<Card.Header>
		<Card.Title>{m.stats_focus_title()}</Card.Title>
		<Card.Description>{m.stats_focus_desc()}</Card.Description>
	</Card.Header>
	<Card.Content>
		{#if !hasData}
			<div class="flex h-44 items-center justify-center text-sm text-muted-foreground">
				{m.stats_focus_empty()}
			</div>
		{:else}
			<div class="space-y-4">
				<div class="flex h-3 w-full overflow-hidden rounded-full bg-muted">
					{#each breakdown as item (item.level)}
						{#if item.percent > 0}
							<div
								class="h-full {FOCUS_LEVEL_META[item.level].barClass}"
								style="width: {item.percent}%"
							></div>
						{/if}
					{/each}
				</div>

				<div class="space-y-3">
					{#each breakdown as item (item.level)}
						{@const meta = FOCUS_LEVEL_META[item.level]}
						<div class="space-y-1">
							<div class="flex items-center justify-between text-sm">
								<span class="flex items-center gap-2 font-medium">
									<span class="size-2.5 rounded-full {meta.dotClass}"></span>
									{meta.label}
								</span>
								<span class="font-mono text-sm tabular-nums">
									{formatDuration(item.seconds)}
									<span class="text-xs text-muted-foreground">({item.percent}%)</span>
								</span>
							</div>
							<div class="h-1.5 w-full overflow-hidden rounded-full bg-muted">
								<div
									class="h-full rounded-full {meta.barClass}"
									style="width: {item.percent}%"
								></div>
							</div>
						</div>
					{/each}
				</div>
			</div>
		{/if}
	</Card.Content>
</Card.Root>
