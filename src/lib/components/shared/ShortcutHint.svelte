<script lang="ts">
	import { onMount } from 'svelte';
	import * as Kbd from '#lib/components/ui/kbd/index.js';
	import {
		formatHotkeyInline,
		formatHotkeyTokens,
		isMacPlatform,
		type HotkeySpec
	} from '#lib/shortcuts/format.js';
	import { SHORTCUT_DEFS, type ShortcutId } from '#lib/shortcuts/registry.js';
	import { cn } from '#lib/utils.js';

	interface Props {
		id: ShortcutId;
		variant?: 'kbd' | 'menu' | 'command';
		/** Override hotkey spec (rarely needed; defaults to SHORTCUT_DEFS[id].hotkey). */
		hotkey?: HotkeySpec;
		/** Show alternate hotkeys alongside primary (used in cheatsheet). */
		showAlt?: boolean;
		/** Hide on mobile / touch-only viewports (true for inline UI hints, false for cheatsheet). */
		responsive?: boolean;
		class?: string;
	}

	let {
		id,
		variant = 'kbd',
		hotkey,
		showAlt = false,
		responsive = true,
		class: className
	}: Props = $props();

	let isMac = $state(false);

	onMount(() => {
		isMac = isMacPlatform();
	});

	const def = $derived(SHORTCUT_DEFS[id]);
	const activeHotkey = $derived(hotkey ?? def.hotkey);
	const tokenSteps = $derived(formatHotkeyTokens(activeHotkey, isMac));
	const altTokenSteps = $derived(
		showAlt && def.altHotkeys ? def.altHotkeys.map((alt) => formatHotkeyTokens(alt, isMac)) : []
	);
	const inlineText = $derived(formatHotkeyInline(activeHotkey, isMac));
	const visibilityClass = $derived(
		responsive ? 'hidden sm:inline-flex [@media(hover:none)]:hidden' : 'inline-flex'
	);
</script>

{#if variant === 'menu' || variant === 'command'}
	<span
		class={cn(
			visibilityClass,
			'items-center font-sans text-xs tracking-normal text-muted-foreground',
			className
		)}
	>
		{inlineText}
	</span>
{:else}
	<span class={cn(visibilityClass, 'items-center gap-1', className)}>
		<Kbd.Group>
			{#each tokenSteps as step, stepIdx (stepIdx)}
				{#each step as token, tokenIdx (tokenIdx)}
					<Kbd.Root>{token}</Kbd.Root>
				{/each}
			{/each}
		</Kbd.Group>
		{#each altTokenSteps as altSteps, altIdx (altIdx)}
			<span class="text-xs text-muted-foreground/70">/</span>
			<Kbd.Group>
				{#each altSteps as step, stepIdx (stepIdx)}
					{#each step as token, tokenIdx (tokenIdx)}
						<Kbd.Root>{token}</Kbd.Root>
					{/each}
				{/each}
			</Kbd.Group>
		{/each}
	</span>
{/if}
