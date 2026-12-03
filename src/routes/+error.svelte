<script lang="ts">
	import { page } from '$app/state';
	import AlertTriangle from '@lucide/svelte/icons/alert-triangle';
	import ArrowLeft from '@lucide/svelte/icons/arrow-left';
	import LayoutDashboard from '@lucide/svelte/icons/layout-dashboard';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as m from '#lib/paraglide/messages.js';
</script>

<div class="flex min-h-[75vh] flex-col items-center justify-center px-4 text-center">
	<div class="flex size-12 items-center justify-center rounded-xl bg-muted">
		<AlertTriangle class="size-6 text-muted-foreground" />
	</div>
	<p class="mt-4 font-mono text-xs font-medium text-muted-foreground">
		{m.error_code_prefix({ status: String(page.status) })}
	</p>
	<h1 class="mt-1 text-xl font-semibold tracking-tight">{m.error_generic_title()}</h1>
	<p class="mt-2 max-w-md text-sm text-muted-foreground">
		{page.error?.message ?? m.error_generic_desc()}
	</p>
	<div class="mt-6 flex items-center gap-2">
		<Button variant="outline" size="sm" onclick={() => history.back()}>
			<ArrowLeft class="size-4" />
			{m.common_go_back()}
		</Button>
		<Button href="/" size="sm">
			<LayoutDashboard class="size-4" />
			{m.nav_dashboard()}
		</Button>
	</div>
</div>
