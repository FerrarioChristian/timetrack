<script lang="ts">
	import { enhance } from '$app/forms';
	import { toast } from 'svelte-sonner';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import type { GoalProgressView } from '#lib/server/services/goal.service.js';
	import * as m from '#lib/paraglide/messages.js';

	interface Props {
		open: boolean;
		categories: Array<{ id: string; name: string }>;
		activities: Array<{ id: string; name: string }>;
		editing?: GoalProgressView | null;
		onClose: () => void;
	}

	let { open = $bindable(), categories, activities, editing = null, onClose }: Props = $props();

	let period = $state<'WEEKLY' | 'MONTHLY'>('WEEKLY');
	let goalType = $state<'TARGET' | 'LIMIT'>('TARGET');
	let scope = $state<'global' | 'category' | 'activity'>('global');
	let categoryId = $state('');
	let activityId = $state('');
	let hours = $state(5);
	let minutes = $state(0);
	let submitting = $state(false);

	$effect(() => {
		if (open) {
			if (editing) {
				period = editing.period;
				goalType = editing.goalType;
				scope = editing.scope;
				categoryId = editing.categoryId ?? '';
				activityId = editing.activityId ?? '';
				hours = Math.floor(editing.targetMinutes / 60);
				minutes = editing.targetMinutes % 60;
			} else {
				period = 'WEEKLY';
				goalType = 'TARGET';
				scope = 'global';
				categoryId = categories[0]?.id ?? '';
				activityId = activities[0]?.id ?? '';
				hours = 5;
				minutes = 0;
			}
		}
	});
</script>

<Dialog.Root bind:open>
	<Dialog.Content class="sm:max-w-md">
		<Dialog.Header>
			<Dialog.Title>{editing ? m.goals_edit() : m.goals_new()}</Dialog.Title>
		</Dialog.Header>

		<form
			method="POST"
			action={editing ? '?/update' : '?/create'}
			use:enhance={() => {
				submitting = true;
				return async ({ result, update }) => {
					submitting = false;
					if (result.type === 'success') {
						toast.success(editing ? 'Goal updated' : 'Goal created');
						onClose();
					} else if (result.type === 'failure') {
						toast.error(String(result.data?.error ?? 'Could not save goal'));
					}
					await update();
				};
			}}
			class="space-y-4 pt-2"
		>
			{#if editing}
				<input type="hidden" name="id" value={editing.id} />
			{/if}

			<div class="grid grid-cols-2 gap-3">
				<div class="space-y-1.5">
					<Label for="goal-period">{m.goals_period()}</Label>
					<select
						id="goal-period"
						name="period"
						bind:value={period}
						class="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"
					>
						<option value="WEEKLY">{m.goals_period_weekly()}</option>
						<option value="MONTHLY">{m.goals_period_monthly()}</option>
					</select>
				</div>

				<div class="space-y-1.5">
					<Label for="goal-type">{m.goals_type()}</Label>
					<select
						id="goal-type"
						name="goalType"
						bind:value={goalType}
						class="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"
					>
						<option value="TARGET">{m.goals_type_target()}</option>
						<option value="LIMIT">{m.goals_type_limit()}</option>
					</select>
				</div>
			</div>

			<div class="space-y-1.5">
				<Label for="goal-scope">{m.goals_scope()}</Label>
				<select
					id="goal-scope"
					name="scope"
					bind:value={scope}
					class="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"
				>
					<option value="global">{m.goals_scope_global()}</option>
					<option value="category" disabled={categories.length === 0}>
						{m.goals_scope_category()}
					</option>
					<option value="activity" disabled={activities.length === 0}>
						{m.goals_scope_activity()}
					</option>
				</select>
			</div>

			{#if scope === 'category'}
				<div class="space-y-1.5">
					<Label for="goal-cat">{m.goals_scope_category()}</Label>
					<select
						id="goal-cat"
						name="categoryId"
						required
						bind:value={categoryId}
						class="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"
					>
						{#each categories as c (c.id)}
							<option value={c.id}>{c.name}</option>
						{/each}
					</select>
				</div>
			{:else if scope === 'activity'}
				<div class="space-y-1.5">
					<Label for="goal-act">{m.goals_scope_activity()}</Label>
					<select
						id="goal-act"
						name="activityId"
						required
						bind:value={activityId}
						class="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"
					>
						{#each activities as a (a.id)}
							<option value={a.id}>{a.name}</option>
						{/each}
					</select>
				</div>
			{/if}

			<div class="grid grid-cols-2 gap-3">
				<div class="space-y-1.5">
					<Label for="goal-hours">{m.goals_target_hours()}</Label>
					<Input id="goal-hours" name="hours" type="number" min={0} max={999} bind:value={hours} />
				</div>
				<div class="space-y-1.5">
					<Label for="goal-minutes">{m.goals_target_minutes()}</Label>
					<Input
						id="goal-minutes"
						name="minutes"
						type="number"
						min={0}
						max={59}
						step={5}
						bind:value={minutes}
					/>
				</div>
			</div>

			<Dialog.Footer class="pt-2">
				<Button type="button" variant="ghost" onclick={onClose}>{m.common_cancel()}</Button>
				<Button type="submit" disabled={submitting}>
					{editing ? m.common_save() : m.common_create()}
				</Button>
			</Dialog.Footer>
		</form>
	</Dialog.Content>
</Dialog.Root>
