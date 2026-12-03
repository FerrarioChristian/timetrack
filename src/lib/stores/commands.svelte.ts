import { untrack } from 'svelte';
import {
	SHORTCUT_DEFS,
	resolveHighestPriorityShortcut,
	type ShortcutDef,
	type ShortcutId,
	type ShortcutScope
} from '#lib/shortcuts/registry.js';

export type ShortcutHandler = () => void | Promise<void>;

export interface ShortcutHandlerConfig {
	run: ShortcutHandler;
	when?: () => boolean;
	label?: () => string;
}

export type ShortcutBindingValue = ShortcutHandler | ShortcutHandlerConfig | undefined;

interface RegisteredEntry {
	token: symbol;
	id: ShortcutId;
	run: ShortcutHandler;
	when?: () => boolean;
	label?: () => string;
}

export interface ActiveCommandView {
	id: ShortcutId;
	def: ShortcutDef;
	label: string;
	run: ShortcutHandler;
}

class CommandRegistry {
	paletteOpen = $state(false);
	cheatsheetOpen = $state(false);
	pendingChord = $state<string | null>(null);
	/** Incremented on register/unregister so derived UI (Command Palette) stays reactive. */
	private revision = $state(0);
	private revisionCounter = 0;

	private entries = new Map<ShortcutId, RegisteredEntry[]>();

	register(id: ShortcutId, entry: Omit<RegisteredEntry, 'token' | 'id'>): () => void {
		const token = Symbol(id);
		const list = this.entries.get(id) ?? [];
		list.push({ token, id, ...entry });
		this.entries.set(id, list);
		untrack(() => {
			this.revision = ++this.revisionCounter;
		});

		return () => {
			const current = this.entries.get(id);
			if (!current) return;
			const next = current.filter((item) => item.token !== token);
			if (next.length === 0) {
				this.entries.delete(id);
			} else {
				this.entries.set(id, next);
			}
			untrack(() => {
				this.revision = ++this.revisionCounter;
			});
		};
	}

	/**
	 * Returns the most recently registered active entry for `id`, or `null` if none passes `when()`.
	 */
	getActiveEntry(id: ShortcutId): RegisteredEntry | null {
		void this.revision;
		const list = this.entries.get(id);
		if (!list || list.length === 0) return null;
		for (let i = list.length - 1; i >= 0; i--) {
			const entry = list[i];
			if (!entry.when || entry.when()) {
				return entry;
			}
		}
		return null;
	}

	hasActiveCommand(id: ShortcutId): boolean {
		return this.getActiveEntry(id) !== null;
	}

	resolveForIds(candidateIds: readonly ShortcutId[]): RegisteredEntry | null {
		const winningId = resolveHighestPriorityShortcut(candidateIds, (id) =>
			this.hasActiveCommand(id)
		);
		return winningId ? this.getActiveEntry(winningId) : null;
	}

	execute(id: ShortcutId): boolean {
		const entry = this.getActiveEntry(id);
		if (!entry) return false;
		void entry.run();
		return true;
	}

	listActivePaletteCommands(scopes: readonly ShortcutScope[]): ActiveCommandView[] {
		void this.revision;
		const scopeSet = new Set(scopes);
		const results: ActiveCommandView[] = [];

		for (const def of Object.values(SHORTCUT_DEFS)) {
			if (!def.palette || !scopeSet.has(def.scope)) continue;
			const entry = this.getActiveEntry(def.id);
			if (!entry) continue;
			results.push({
				id: def.id,
				def,
				label: entry.label ? entry.label() : def.label(),
				run: entry.run
			});
		}

		return results;
	}

	openPalette(): void {
		this.cheatsheetOpen = false;
		this.paletteOpen = true;
	}

	closePalette(): void {
		this.paletteOpen = false;
	}

	togglePalette(): void {
		if (this.paletteOpen) {
			this.paletteOpen = false;
		} else {
			this.cheatsheetOpen = false;
			this.paletteOpen = true;
		}
	}

	openCheatsheet(): void {
		this.paletteOpen = false;
		this.cheatsheetOpen = true;
	}

	closeCheatsheet(): void {
		this.cheatsheetOpen = false;
	}

	toggleCheatsheet(): void {
		if (this.cheatsheetOpen) {
			this.cheatsheetOpen = false;
		} else {
			this.paletteOpen = false;
			this.cheatsheetOpen = true;
		}
	}
}

export const commandRegistry = new CommandRegistry();

/**
 * Registers scoped shortcut handlers for the lifetime of the calling component.
 * Automatically unregisters cleanly on unmount or when reactive dependencies change.
 */
export function useShortcuts(
	handlers: Partial<Record<ShortcutId, ShortcutBindingValue>>,
	options?: { when?: () => boolean }
): void {
	$effect(() => {
		const unsubscribers: Array<() => void> = [];
		const sharedWhen = options?.when;

		for (const [rawId, binding] of Object.entries(handlers)) {
			if (!binding) continue;
			const id = rawId as ShortcutId;
			if (typeof binding === 'function') {
				unsubscribers.push(
					commandRegistry.register(id, {
						run: binding,
						when: sharedWhen
					})
				);
			} else {
				const entryWhen = binding.when;
				const combinedWhen =
					sharedWhen && entryWhen ? () => sharedWhen() && entryWhen() : (entryWhen ?? sharedWhen);
				unsubscribers.push(
					commandRegistry.register(id, {
						run: binding.run,
						when: combinedWhen,
						label: binding.label
					})
				);
			}
		}

		return () => {
			for (const unsubscribe of unsubscribers) {
				unsubscribe();
			}
		};
	});
}
