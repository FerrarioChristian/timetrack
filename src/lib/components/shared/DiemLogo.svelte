<script lang="ts">
	interface Props {
		class?: string;
	}

	let { class: className = 'size-5' }: Props = $props();
</script>

<svg
	xmlns="http://www.w3.org/2000/svg"
	viewBox="0 0 24 24"
	fill="none"
	stroke="currentColor"
	stroke-width="2.2"
	stroke-linecap="round"
	stroke-linejoin="round"
	class={className}
	aria-hidden="true"
>
	<!-- Geometric D formed as a sun/dial arc -->
	<path d="M6 4v16" />
	<path d="M6 4h4.5a8 8 0 0 1 0 16H6" />
	<!-- Focal point / clock center -->
	<circle cx="11.5" cy="12" r="1.5" fill="currentColor" stroke="none" />
	<path d="M11.5 12l2.8-2.8" />
</svg>
