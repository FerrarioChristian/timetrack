<script lang="ts">
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import ShortcutHint from '#lib/components/shared/ShortcutHint.svelte';
	import {
		SHORTCUT_DEFS,
		SHORTCUT_GROUP_ORDER,
		getShortcutGroupLabel,
		type ShortcutDef,
		type ShortcutGroup
	} from '#lib/shortcuts/registry.js';
	import { commandRegistry } from '#lib/stores/commands.svelte.js';
	import * as m from '#lib/paraglide/messages.js';

	const groupedShortcuts = $derived<Array<{ group: ShortcutGroup; items: ShortcutDef[] }>>(
		SHORTCUT_GROUP_ORDER.map((group) => ({
			group,
			items: Object.values(SHORTCUT_DEFS).filter(
				(def) => def.group === group && def.cheatsheet !== false
			)
		})).filter((section) => section.items.length > 0)
	);
</script>

<Dialog.Root bind:open={commandRegistry.cheatsheetOpen}>
	<Dialog.Content class="max-h-[82vh] overflow-hidden p-0 sm:max-w-2xl">
		<Dialog.Header class="border-b px-6 py-4">
			<Dialog.Title>{m.cheatsheet_title()}</Dialog.Title>
			<Dialog.Description>{m.cheatsheet_description()}</Dialog.Description>
		</Dialog.Header>

		<div class="grid max-h-[64vh] gap-6 overflow-y-auto px-6 py-5 sm:grid-cols-2">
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
	</Dialog.Content>
</Dialog.Root>
