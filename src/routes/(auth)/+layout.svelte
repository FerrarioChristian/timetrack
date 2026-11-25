<script lang="ts">
	import type { Snippet } from 'svelte';
	import ThemeToggle from '#lib/components/layout/ThemeToggle.svelte';

	let { children }: { children: Snippet } = $props();
</script>

<div
	class="relative flex min-h-screen flex-col items-center justify-center bg-background px-4 py-12"
>
	<div class="absolute top-4 right-4">
		<ThemeToggle variant="outline" />
	</div>

	<div class="w-full max-w-sm">
		{@render children()}
	</div>
</div>
