<script lang="ts">
	import Search from '@lucide/svelte/icons/search';
	import X from '@lucide/svelte/icons/x';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import ShortcutHint from '#lib/components/shared/ShortcutHint.svelte';
	import { focusInputAfterOpen } from '#lib/shortcuts/dialog.js';
	import {
		SHORTCUT_DEFS,
		SHORTCUT_GROUP_ORDER,
		getShortcutGroupLabel,
		matchesShortcutSearch,
		type ShortcutDef,
		type ShortcutGroup
	} from '#lib/shortcuts/registry.js';
	import { commandRegistry } from '#lib/stores/commands.svelte.js';
	import * as m from '#lib/paraglide/messages.js';

	let search = $state('');
	let searchInputEl = $state<HTMLInputElement | null>(null);

	$effect(() => {
		if (!commandRegistry.cheatsheetOpen) {
			search = '';
		}
	});

	const groupedShortcuts = $derived<Array<{ group: ShortcutGroup; items: ShortcutDef[] }>>(
		SHORTCUT_GROUP_ORDER.map((group) => ({
			group,
			items: Object.values(SHORTCUT_DEFS).filter(
				(def) =>
					def.group === group && def.cheatsheet !== false && matchesShortcutSearch(def, search)
			)
		})).filter((section) => section.items.length > 0)
	);

	function handleSearchKeydown(event: KeyboardEvent) {
		if (event.key === 'Escape' && search.length > 0) {
			event.preventDefault();
			event.stopPropagation();
			search = '';
		}
	}
</script>

<Dialog.Root bind:open={commandRegistry.cheatsheetOpen}>
	<Dialog.Content
		onOpenAutoFocus={(e) => {
			e.preventDefault();
			focusInputAfterOpen(() => searchInputEl);
		}}
		class="max-h-[82vh] overflow-hidden p-0 sm:max-w-2xl"
	>
		<Dialog.Header class="space-y-3 border-b px-6 py-4">
			<div>
				<Dialog.Title>{m.cheatsheet_title()}</Dialog.Title>
				<Dialog.Description>{m.cheatsheet_description()}</Dialog.Description>
			</div>

			<div class="relative">
				<Search
					class="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
				/>
				<Input
					bind:ref={searchInputEl}
					bind:value={search}
					placeholder={m.cheatsheet_search_placeholder()}
					aria-label={m.cheatsheet_search_placeholder()}
					onkeydown={handleSearchKeydown}
					class="pr-8 pl-8"
				/>
				{#if search.length > 0}
					<button
						type="button"
						onclick={() => {
							search = '';
							searchInputEl?.focus();
						}}
						aria-label={m.common_clear_search()}
						class="absolute top-1/2 right-2 -translate-y-1/2 rounded-sm p-0.5 text-muted-foreground hover:text-foreground"
					>
						<X class="size-3.5" />
					</button>
				{/if}
			</div>
		</Dialog.Header>

		{#if groupedShortcuts.length === 0}
			<div class="px-6 py-12 text-center text-sm text-muted-foreground">
				{m.cheatsheet_empty()}
			</div>
		{:else}
			<div class="grid max-h-[60vh] gap-6 overflow-y-auto px-6 py-5 sm:grid-cols-2">
				{#each groupedShortcuts as section (section.group)}
					<section class="space-y-2.5">
						<h3 class="text-xs font-medium tracking-wide text-muted-foreground uppercase">
							{getShortcutGroupLabel(section.group)}
						</h3>
						<ul class="divide-y divide-border/60">
							{#each section.items as def (def.id)}
								<li class="flex items-center justify-between gap-3 py-1.5 text-sm">
									<span class="truncate text-foreground">{def.label()}</span>
									<ShortcutHint
										id={def.id}
										variant="kbd"
										showAlt={true}
										responsive={false}
										class="shrink-0"
									/>
								</li>
							{/each}
						</ul>
					</section>
				{/each}
			</div>
		{/if}
	</Dialog.Content>
</Dialog.Root>
