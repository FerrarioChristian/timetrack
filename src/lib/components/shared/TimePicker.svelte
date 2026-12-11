<script lang="ts">
	import Clock from '@lucide/svelte/icons/clock';
	import X from '@lucide/svelte/icons/x';
	import * as Popover from '#lib/components/ui/popover/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { cn } from '#lib/utils.js';
	import * as m from '#lib/paraglide/messages.js';

	interface Props {
		value: string;
		name?: string;
		id?: string;
		placeholder?: string;
		clearable?: boolean;
		disabled?: boolean;
		class?: string;
		ariaLabel?: string;
		inputRef?: HTMLInputElement | null;
		onValueChange?: (next: string) => void;
	}

	let {
		value = $bindable(''),
		name,
		id,
		placeholder = 'HH:MM',
		clearable = true,
		disabled = false,
		class: className = '',
		ariaLabel,
		inputRef = $bindable(null),
		onValueChange
	}: Props = $props();

	const HOURS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
	const MINUTES = ['00', '05', '10', '15', '20', '25', '30', '35', '40', '45', '50', '55'];

	let open = $state(false);
	let text = $state('');
	let focused = $state(false);

	let parsed = $derived.by(() => {
		const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value.trim());
		return m ? { hour: m[1], minute: m[2] } : null;
	});

	$effect(() => {
		if (!focused) {
			text = value;
		}
	});

	function commit(next: string) {
		value = next;
		text = next;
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

	/**
	 * Parses flexible human time input:
	 * - "18:30" or "9:5" -> "18:30" / "09:05"
	 * - "18" -> "18:00" (default round hour :00)
	 * - "1830" -> "18:30"
	 * - "930" -> "09:30"
	 */
	function parseFlexibleTime(raw: string): string | null {
		const trimmed = raw.trim();
		if (!trimmed) return clearable ? '' : null;

		const colonMatch = /^(\d{1,2})[:.](\d{1,2})$/.exec(trimmed);
		if (colonMatch) {
			const h = Number(colonMatch[1]);
			const m = Number(colonMatch[2]);
			if (h >= 0 && h <= 23 && m >= 0 && m <= 59) {
				return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
			}
			return null;
		}

		// Hour-only input (e.g. "18") -> defaults to round :00 minutes
		const hourOnly = /^(\d{1,2})$/.exec(trimmed);
		if (hourOnly) {
			const h = Number(hourOnly[1]);
			if (h >= 0 && h <= 23) {
				return `${String(h).padStart(2, '0')}:00`;
			}
			return null;
		}

		// 3 digits (e.g. "930" -> "09:30")
		const threeDigits = /^(\d)(\d{2})$/.exec(trimmed);
		if (threeDigits) {
			const h = Number(threeDigits[1]);
			const m = Number(threeDigits[2]);
			if (h >= 0 && h <= 9 && m >= 0 && m <= 59) {
				return `0${h}:${String(m).padStart(2, '0')}`;
			}
			return null;
		}

		// 4 digits (e.g. "1830" -> "18:30")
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

	function applyText() {
		const normalized = parseFlexibleTime(text);
		if (normalized !== null) {
			commit(normalized);
		} else {
			text = value;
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

<div class={cn('relative flex items-center', className)}>
	<Input
		bind:ref={inputRef}
		{id}
		type="text"
		inputmode="numeric"
		autocomplete="off"
		{disabled}
		{placeholder}
		aria-label={ariaLabel}
		bind:value={text}
		oninput={() => {
			const trimmed = text.trim();
			if (/^([01]\d|2[0-3]):([0-5]\d)$/.test(trimmed)) {
				value = trimmed;
				onValueChange?.(trimmed);
			} else if (trimmed === '' && clearable) {
				value = '';
				onValueChange?.('');
			}
		}}
		onfocus={() => {
			focused = true;
		}}
		onblur={() => {
			focused = false;
			applyText();
		}}
		onkeydown={(e) => {
			if (e.key === 'Enter') {
				applyText();
				if (open) {
					e.preventDefault();
					open = false;
				}
			} else if (e.key === 'ArrowDown' && !open && !disabled) {
				e.preventDefault();
				open = true;
			} else if (e.key === 'Escape' && open) {
				e.preventDefault();
				e.stopPropagation();
				text = value;
				open = false;
			} else if (e.key === 'Escape') {
				text = value;
			}
		}}
		class={cn('w-full font-mono tabular-nums', clearable && value ? 'pr-16' : 'pr-9')}
	/>

	<div class="absolute right-1.5 flex items-center gap-0.5">
		{#if clearable && value && !disabled}
			<button
				type="button"
				onclick={() => commit('')}
				class="inline-flex size-6 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
				aria-label={m.picker_clear_time()}
			>
				<X class="size-3.5" />
			</button>
		{/if}

		<Popover.Root bind:open>
			<Popover.Trigger>
				{#snippet child({ props })}
					<button
						{...props}
						type="button"
						{disabled}
						class="inline-flex size-6 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:pointer-events-none disabled:opacity-50"
						aria-label={m.picker_open_time()}
					>
						<Clock class="size-3.5" />
					</button>
				{/snippet}
			</Popover.Trigger>

			<Popover.Content class="w-60 p-3" align="end">
				<div class="space-y-3">
					<div class="grid grid-cols-2 gap-2">
						<div class="space-y-1">
							<div class="px-1 text-xs font-medium tracking-wide text-muted-foreground uppercase">
								{m.picker_hour()}
							</div>
							<div class="grid max-h-44 grid-cols-2 gap-1 overflow-y-auto pr-1">
								{#each HOURS as h (h)}
									<button
										type="button"
										onclick={() => pickHour(h)}
										class={cn(
											'rounded-md px-1.5 py-1 text-center font-mono text-xs tabular-nums transition-colors',
											parsed?.hour === h
												? 'bg-primary font-semibold text-primary-foreground'
												: 'hover:bg-accent hover:text-accent-foreground'
										)}
									>
										{h}
									</button>
								{/each}
							</div>
						</div>

						<div class="space-y-1">
							<div class="px-1 text-xs font-medium tracking-wide text-muted-foreground uppercase">
								{m.picker_min()}
							</div>
							<div class="grid max-h-44 grid-cols-2 gap-1 overflow-y-auto pr-1">
								{#each MINUTES as min (min)}
									<button
										type="button"
										onclick={() => pickMinute(min)}
										class={cn(
											'rounded-md px-1.5 py-1 text-center font-mono text-xs tabular-nums transition-colors',
											parsed?.minute === min
												? 'bg-primary font-semibold text-primary-foreground'
												: 'hover:bg-accent hover:text-accent-foreground'
										)}
									>
										:{min}
									</button>
								{/each}
							</div>
						</div>
					</div>

					<div class="flex items-center justify-between gap-2 border-t pt-2">
						<Button
							type="button"
							variant="ghost"
							size="sm"
							class="h-7 px-2 text-xs"
							onclick={setNow}
						>
							{m.picker_now()}
						</Button>
						<div class="flex items-center gap-1">
							{#if clearable && value}
								<Button
									type="button"
									variant="ghost"
									size="sm"
									class="h-7 px-2 text-xs text-muted-foreground"
									onclick={() => {
										commit('');
										open = false;
									}}
								>
									{m.common_clear()}
								</Button>
							{/if}
							<Button
								type="button"
								size="sm"
								class="h-7 px-2.5 text-xs"
								onclick={() => {
									open = false;
								}}
							>
								{m.common_done()}
							</Button>
						</div>
					</div>
				</div>
			</Popover.Content>
		</Popover.Root>
	</div>
</div>
