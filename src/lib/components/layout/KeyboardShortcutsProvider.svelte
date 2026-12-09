<script lang="ts">
	import { goto } from '$app/navigation';
	import {
		createHotkeys,
		getHotkeyManager,
		type CreateHotkeyDefinition,
		type RegisterableHotkey
	} from '@tanstack/svelte-hotkeys';
	import { useSidebar } from '#lib/components/ui/sidebar/context.svelte.js';
	import * as Kbd from '#lib/components/ui/kbd/index.js';
	import { normalizeHotkeyKey, type HotkeySpec } from '#lib/shortcuts/format.js';
	import {
		SHORTCUT_DEFS,
		getAllShortcutHotkeys,
		type ShortcutId
	} from '#lib/shortcuts/registry.js';
	import { commandRegistry, useShortcuts } from '#lib/stores/commands.svelte.js';
	import { undoToast } from '#lib/stores/undo-toast.svelte.js';
	import * as m from '#lib/paraglide/messages.js';

	const sidebar = useSidebar();

	const OVERLAY_SELECTOR = [
		'[data-state="open"][role="dialog"]',
		'[data-state="open"][role="alertdialog"]',
		'[data-state="open"][role="menu"]',
		'[data-state="open"][role="listbox"]',
		'[data-state="open"][data-slot="popover-content"]',
		'[data-state="open"][data-slot="select-content"]',
		'[data-state="open"][data-slot="sheet-content"]'
	].join(', ');

	function hasOpenOverlay(): boolean {
		if (typeof document === 'undefined') return false;
		return document.querySelector(OVERLAY_SELECTOR) !== null;
	}

	function isEditableElement(el: Element | null): boolean {
		if (!el || !(el instanceof HTMLElement)) return false;
		const tag = el.tagName;
		if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
		if (el.isContentEditable) return true;
		return el.getAttribute('contenteditable') === 'true';
	}

	// Register global commands in the reactive command registry
	useShortcuts({
		'general.palette': () => commandRegistry.togglePalette(),
		'general.cheatsheet': () => commandRegistry.toggleCheatsheet(),
		'general.toggleSidebar': () => {
			sidebar.toggle();
		},
		'general.undo': {
			run: () => {
				void undoToast.triggerLatest();
			},
			when: () => undoToast.canUndo
		},
		'nav.back': () => {
			if (typeof window !== 'undefined' && window.history.length > 1) {
				window.history.back();
			}
		},
		'nav.today': () => {
			void goto('/');
		},
		'nav.tomorrow': () => {
			void goto('/tomorrow');
		},
		'nav.calendar': () => {
			void goto('/calendar');
		},
		'nav.stats': () => {
			void goto('/stats');
		},
		'nav.activities': () => {
			void goto('/activities');
		},
		'nav.routines': () => {
			void goto('/routines');
		},
		'nav.goals': () => {
			void goto('/goals');
		},
		'nav.categories': () => {
			void goto('/categories');
		}
	});

	// Group every unique physical/logical trigger hotkey once so TanStack Hotkeys
	// never sees duplicate registrations, and resolve scope priority at trigger time.
	interface HotkeyBucket {
		hotkey: HotkeySpec;
		ids: ShortcutId[];
		allowEverywhere: boolean;
		isEscape: boolean;
		isSequence: boolean;
	}

	const hotkeyBuckets: HotkeyBucket[] = (() => {
		const byKey: Record<string, HotkeyBucket> = {};
		for (const def of Object.values(SHORTCUT_DEFS)) {
			if (def.metadataOnly) continue;
			for (const spec of getAllShortcutHotkeys(def)) {
				const key = normalizeHotkeyKey(spec);
				const existing = byKey[key];
				if (existing) {
					if (!existing.ids.includes(def.id)) {
						existing.ids.push(def.id);
					}
					if (def.allowEverywhere) existing.allowEverywhere = true;
				} else {
					byKey[key] = {
						hotkey: spec,
						ids: [def.id],
						allowEverywhere: Boolean(def.allowEverywhere),
						isEscape: spec === 'Escape',
						isSequence: Array.isArray(spec)
					};
				}
			}
		}
		return Object.values(byKey);
	})();

	const definitions: CreateHotkeyDefinition[] = hotkeyBuckets.map((bucket) => {
		const hotkey = bucket.hotkey as RegisterableHotkey;

		if (bucket.allowEverywhere) {
			return {
				hotkey,
				callback: (event) => {
					if (event.isComposing) return;
					const resolved = commandRegistry.resolveForIds(bucket.ids);
					if (resolved) void resolved.run();
				},
				options: {
					ignoreInputs: false,
					preventDefault: true,
					stopPropagation: true,
					conflictBehavior: 'allow',
					enabled: () => commandRegistry.resolveForIds(bucket.ids) !== null
				}
			};
		}

		if (bucket.isEscape) {
			return {
				hotkey,
				callback: (event) => {
					if (event.isComposing || hasOpenOverlay()) return;
					const activeEl = document.activeElement;
					if (isEditableElement(activeEl) && activeEl instanceof HTMLElement) {
						activeEl.blur();
						return;
					}
					const resolved = commandRegistry.resolveForIds(bucket.ids);
					if (resolved) void resolved.run();
				},
				options: {
					ignoreInputs: false,
					ignoreDefaultPrevented: true,
					preventDefault: false,
					stopPropagation: false,
					conflictBehavior: 'allow',
					enabled: () => {
						if (hasOpenOverlay()) return false;
						if (isEditableElement(document.activeElement)) return true;
						return commandRegistry.resolveForIds(bucket.ids) !== null;
					}
				}
			};
		}

		return {
			hotkey,
			callback: (event) => {
				if (event.isComposing) return;
				if (hasOpenOverlay() || isEditableElement(document.activeElement)) return;
				const resolved = commandRegistry.resolveForIds(bucket.ids);
				if (!resolved) return;
				// Allow OS key-repeat for list traversal (`j`/`k`), but ignore repeat on actions (`Space`, etc.)
				if (event.repeat && !resolved.id.startsWith('list.')) return;
				event.preventDefault();
				event.stopPropagation();
				void resolved.run();
			},
			options: {
				ignoreInputs: true,
				preventDefault: true,
				stopPropagation: true,
				conflictBehavior: 'allow',
				...(bucket.isSequence ? { timeout: 1000 } : {}),
				enabled: () => {
					if (hasOpenOverlay() || isEditableElement(document.activeElement)) return false;
					return commandRegistry.resolveForIds(bucket.ids) !== null;
				}
			}
		};
	});

	createHotkeys(definitions);

	// Observe in-progress chord sequences (e.g. pressing G before T/M/C/G) for subtle UI feedback
	$effect(() => {
		if (typeof document === 'undefined') return;
		const manager = getHotkeyManager();
		const syncPending = () => {
			let pending: string | null = null;
			for (const reg of manager.registrations.state.values()) {
				if (reg.kind === 'sequence' && reg.currentIndex > 0) {
					const firstStep = Array.isArray(reg.hotkey) ? reg.hotkey[0] : null;
					if (typeof firstStep === 'string') {
						pending = firstStep;
						break;
					}
				}
			}
			commandRegistry.pendingChord = pending;
		};

		const subscription = manager.registrations.subscribe(syncPending);
		return () => {
			subscription.unsubscribe();
			commandRegistry.pendingChord = null;
		};
	});
</script>

{#if commandRegistry.pendingChord}
	<div
		role="status"
		aria-live="polite"
		class="pointer-events-none fixed right-4 bottom-4 z-40 hidden items-center gap-1.5 rounded-xl border bg-popover px-3 py-1.5 text-xs text-popover-foreground shadow-md sm:inline-flex [@media(hover:none)]:hidden"
	>
		<Kbd.Root>{commandRegistry.pendingChord}</Kbd.Root>
		<span class="text-muted-foreground">
			{m.shortcuts_pending_chord({ key: '' }).replace(/^\s*→\s*/, '→ ')}
		</span>
	</div>
{/if}
