<script lang="ts">
	import Sun from '@lucide/svelte/icons/sun';
	import Moon from '@lucide/svelte/icons/moon';
	import { toggleMode } from 'mode-watcher';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as m from '#lib/paraglide/messages.js';

	interface Props {
		variant?: 'ghost' | 'outline';
		size?: 'icon' | 'icon-sm' | 'sm';
		class?: string;
	}

	let { variant = 'ghost', size = 'icon-sm', class: className = '' }: Props = $props();
</script>

<Button
	{variant}
	{size}
	onclick={toggleMode}
	aria-label={m.common_theme_toggle()}
	class={className}
>
	<Sun class="size-4 scale-100 rotate-0 transition-all dark:scale-0 dark:-rotate-90" />
	<Moon class="absolute size-4 scale-0 rotate-90 transition-all dark:scale-100 dark:rotate-0" />
	<span class="sr-only">{m.common_theme_toggle()}</span>
</Button>
