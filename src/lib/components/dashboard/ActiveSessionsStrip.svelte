<script lang="ts">
	import { enhance } from '$app/forms';
	import Square from '@lucide/svelte/icons/square';
	import { toast } from 'svelte-sonner';
	import * as Card from '#lib/components/ui/card/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { formatClock } from '#lib/utils/duration.js';
	import { getCategoryColor } from '#lib/utils/colors.js';
	import type { ActiveSessionView } from '#lib/server/services/session.service.js';
	import * as m from '#lib/paraglide/messages.js';

	interface Props {
		sessions: ActiveSessionView[];
	}

	let { sessions }: Props = $props();
	let nowMs = $state(Date.now());

	$effect(() => {
		if (sessions.length === 0) return;
		nowMs = Date.now();
		const id = setInterval(() => {
			nowMs = Date.now();
		}, 1000);
		return () => clearInterval(id);
	});
</script>

{#if sessions.length > 0}
	<section class="space-y-3">
		<div class="flex items-center gap-2">
			<span class="size-2 animate-pulse rounded-full bg-emerald-500"></span>
			<h2 class="text-sm font-semibold tracking-tight">{m.dashboard_active_sessions()}</h2>
		</div>

		<div class="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
			{#each sessions as s (s.id)}
				{@const color = getCategoryColor(s.categoryColor)}
				{@const elapsed = Math.max(0, Math.floor((nowMs - new Date(s.startAt).getTime()) / 1000))}
				<Card.Root class="border-emerald-500/35 bg-emerald-500/5 shadow-none">
					<Card.Content class="flex items-center justify-between gap-3 p-4">
						<div class="min-w-0 flex-1 space-y-1">
							<a
								href="/activities/{s.activityId}"
								class="block truncate text-sm font-semibold hover:underline"
							>
								{s.activityName}
							</a>
							<div class="flex items-center gap-2">
								{#if s.categoryName}
									<Badge
										variant="outline"
										class="h-5 px-1.5 text-[11px] font-normal {color.badgeClass}"
									>
										{s.categoryName}
									</Badge>
								{/if}
								<span
									class="font-mono text-sm font-semibold text-emerald-700 tabular-nums dark:text-emerald-300"
								>
									{formatClock(elapsed)}
								</span>
							</div>
						</div>

						<form
							method="POST"
							action="?/stopSession"
							use:enhance={() => {
								return async ({ result, update }) => {
									if (result.type === 'success') toast.success(`Stopped ${s.activityName}`);
									await update();
								};
							}}
						>
							<input type="hidden" name="activityId" value={s.activityId} />
							<Button type="submit" variant="destructive" size="sm">
								<Square class="size-3 fill-current" />
								{m.activities_stop()}
							</Button>
						</form>
					</Card.Content>
				</Card.Root>
			{/each}
		</div>
	</section>
{/if}
