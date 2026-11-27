<script lang="ts">
	import Clock from '@lucide/svelte/icons/clock';
	import X from '@lucide/svelte/icons/x';
	import * as Popover from '#lib/components/ui/popover/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { cn } from '#lib/utils.js';

	interface Props {
		value: string;
		name?: string;
		id?: string;
		placeholder?: string;
		clearable?: boolean;
		disabled?: boolean;
		class?: string;
		ariaLabel?: string;
		onValueChange?: (next: string) => void;
	}

	let {
		value = $bindable(''),
		name,
		id,
		placeholder = 'Set time',
		clearable = true,
		disabled = false,
		class: className = '',
		ariaLabel,
		onValueChange
	}: Props = $props();

	const HOURS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
	const MINUTES = ['00', '05', '10', '15', '20', '25', '30', '35', '40', '45', '50', '55'];

	let open = $state(false);
	let draft = $state('');

	let parsed = $derived.by(() => {
		const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value.trim());
		return m ? { hour: m[1], minute: m[2] } : null;
	});

	$effect(() => {
		if (open) {
			draft = value;
		}
	});

	function commit(next: string) {
		value = next;
		draft = next;
		onValueChange?.(next);
	}

	function pickHour(h: string) {
		const min = parsed?.minute ?? '00';
		commit(`${h}:${min}`);
	}

	function pickMinute(min: string) {
		const h = parsed?.hour ?? '12';
		commit(`${h}:${min}`);
	}

	function parseFlexibleTime(raw: string): string | null {
		const trimmed = raw.trim();
		if (!trimmed) return clearable ? '' : null;

		// Full HH:MM or H:M
		const colonMatch = /^(\d{1,2}):(\d{1,2})$/.exec(trimmed);
		if (colonMatch) {
			const h = Number(colonMatch[1]);
			const m = Number(colonMatch[2]);
			if (h >= 0 && h <= 23 && m >= 0 && m <= 59) {
				return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
			}
			return null;
		}

		// Hour-only input (e.g. "18") -> preserve existing minutes or default to :00!
		const hourOnly = /^(\d{1,2})$/.exec(trimmed);
		if (hourOnly) {
			const h = Number(hourOnly[1]);
			if (h >= 0 && h <= 23) {
				const min = parsed?.minute ?? '00';
				return `${String(h).padStart(2, '0')}:${min}`;
			}
			return null;
		}

		// 4 digits (e.g. "1830")
		const fourDigits = /^(\d{2})(\d{2})$/.exec(trimmed);
		if (fourDigits) {
			const h = Number(fourDigits[1]);
			const m = Number(fourDigits[2]);
			if (h >= 0 && h <= 23 && m >= 0 && m <= 59) {
				return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
			}
			return null;
		}

		return null;
	}

	function applyDraft(closeAfter = false) {
		const normalized = parseFlexibleTime(draft);
		if (normalized !== null) {
			commit(normalized);
			if (closeAfter) open = false;
		} else {
			draft = value;
		}
	}

	function setNow() {
		const d = new Date();
		const hh = String(d.getHours()).padStart(2, '0');
		const mm = String(d.getMinutes()).padStart(2, '0');
		commit(`${hh}:${mm}`);
	}
</script>

{#if name}
	<input type="hidden" {name} {value} />
{/if}

<Popover.Root bind:open>
	<Popover.Trigger>
		{#snippet child({ props })}
			<Button
				{...props}
				{id}
				{disabled}
				variant="outline"
				aria-label={ariaLabel}
				class={cn(
					'justify-between border-transparent bg-input/50 font-normal hover:bg-input/70 dark:bg-input/50 dark:hover:bg-input/70',
					!value && 'text-muted-foreground',
					className
				)}
			>
				<span class="flex min-w-0 items-center gap-2 truncate">
					<Clock class="size-4 shrink-0 text-muted-foreground" />
					<span class={cn('truncate', value && 'font-mono tabular-nums')}>
						{value || placeholder}
					</span>
				</span>
				{#if clearable && value}
					<span
						role="button"
						tabindex={-1}
						onclick={(e) => {
							e.stopPropagation();
							commit('');
						}}
						onkeydown={(e) => {
							if (e.key === 'Enter' || e.key === ' ') {
								e.stopPropagation();
								commit('');
							}
						}}
						class="ml-1 rounded-full p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
						aria-label="Clear time"
					>
						<X class="size-3.5" />
					</span>
				{/if}
			</Button>
		{/snippet}
	</Popover.Trigger>

	<Popover.Content align="start" class="w-64 space-y-3 p-3">
		<div class="flex items-center gap-1.5">
			<Input
				bind:value={draft}
				placeholder="HH:MM (e.g. 18:30)"
				class="font-mono tabular-nums"
				onblur={() => applyDraft(false)}
				onkeydown={(e) => {
					if (e.key === 'Enter') {
						e.preventDefault();
						applyDraft(true);
					}
				}}
			/>
		</div>

		<div class="grid grid-cols-2 gap-2">
			<div class="space-y-1">
				<p class="px-1 text-xs font-medium text-muted-foreground">Hour</p>
				<div class="max-h-44 space-y-0.5 overflow-y-auto pr-1">
					{#each HOURS as h (h)}
						<button
							type="button"
							onclick={() => pickHour(h)}
							class="flex w-full items-center justify-center rounded-xl py-1 font-mono text-sm tabular-nums transition-colors {parsed?.hour ===
							h
								? 'bg-primary font-medium text-primary-foreground'
								: 'hover:bg-muted'}"
						>
							{h}
						</button>
					{/each}
				</div>
			</div>

			<div class="space-y-1">
				<p class="px-1 text-xs font-medium text-muted-foreground">Min</p>
				<div class="max-h-44 space-y-0.5 overflow-y-auto pr-1">
					{#each MINUTES as m (m)}
						<button
							type="button"
							onclick={() => pickMinute(m)}
							class="flex w-full items-center justify-center rounded-xl py-1 font-mono text-sm tabular-nums transition-colors {parsed?.minute ===
							m
								? 'bg-primary font-medium text-primary-foreground'
								: 'hover:bg-muted'}"
						>
							:{m}
						</button>
					{/each}
				</div>
			</div>
		</div>

		<div class="flex items-center justify-between border-t pt-2">
			<div class="flex items-center gap-1">
				<Button type="button" variant="ghost" size="xs" onclick={setNow}>Now</Button>
				{#if clearable && value}
					<Button
						type="button"
						variant="ghost"
						size="xs"
						onclick={() => {
							commit('');
							open = false;
						}}
					>
						Clear
					</Button>
				{/if}
			</div>
			<Button type="button" size="xs" onclick={() => (open = false)}>Done</Button>
		</div>
	</Popover.Content>
</Popover.Root>
