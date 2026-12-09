import { beforeNavigate } from '$app/navigation';
import { useShortcuts } from '#lib/stores/commands.svelte.js';

/**
 * Consistent shadcn-aligned row selection classes (no layout shift, subtle ring + muted fill).
 */
export const SHORTCUT_ROW_CLASS =
	'data-[selected=true]:bg-muted/50 data-[selected=true]:ring-1 data-[selected=true]:ring-inset data-[selected=true]:ring-ring/40';

export interface ListNavigationConfig<T> {
	getItems: () => T[];
	getId: (item: T) => string;
	onOpen?: (item: T) => void;
	/** Optional guard to temporarily disable list navigation (e.g. while switching tabs). */
	when?: () => boolean;
}

export interface ListNavigationController<T> {
	readonly selectedId: string | null;
	readonly selectedIndex: number;
	readonly selectedItem: T | null;
	moveDown: () => void;
	moveUp: () => void;
	jumpFirst: () => void;
	jumpLast: () => void;
	clear: () => void;
	select: (id: string | null) => void;
	isSelected: (id: string) => boolean;
	openSelected: () => void;
}

function scrollRowIntoView(id: string): void {
	if (typeof document === 'undefined') return;
	const escaped = typeof CSS !== 'undefined' && CSS.escape ? CSS.escape(id) : id;
	const el = document.querySelector<HTMLElement>(`[data-shortcut-row="${escaped}"]`);
	el?.scrollIntoView({ block: 'nearest' });
}

function clearRowChildFocus(): void {
	if (typeof document === 'undefined') return;
	const active = document.activeElement;
	if (active instanceof HTMLElement && active.closest('[data-shortcut-row]')) {
		active.blur();
	}
}

/**
 * Reusable Vim-style list selection controller (`j`/`k`, `ArrowDown`/`ArrowUp`,
 * `gg`, `Shift+G`, `Enter`, `Esc`). Automatically reconciles when filters change.
 */
export function createListNavigation<T>(
	config: ListNavigationConfig<T>
): ListNavigationController<T> {
	let selectedId = $state<string | null>(null);
	let lastValidIndex = -1;

	const selectedIndex = $derived.by(() => {
		if (selectedId === null) return -1;
		return config.getItems().findIndex((item) => config.getId(item) === selectedId);
	});

	const selectedItem = $derived.by<T | null>(() => {
		const idx = selectedIndex;
		if (idx < 0) return null;
		return config.getItems()[idx] ?? null;
	});

	// Reconcile when items change: preserve the nearest index so rapid consecutive triaging
	// (complete / postpone / delete) advances smoothly to the next item instead of dropping selection.
	$effect(() => {
		const items = config.getItems();
		const currentId = selectedId;
		if (currentId === null) {
			lastValidIndex = -1;
			return;
		}
		const foundIdx = items.findIndex((item) => config.getId(item) === currentId);
		if (foundIdx >= 0) {
			lastValidIndex = foundIdx;
		} else if (items.length > 0 && lastValidIndex >= 0) {
			const clamped = Math.min(lastValidIndex, items.length - 1);
			lastValidIndex = clamped;
			selectedId = config.getId(items[clamped]);
		} else {
			lastValidIndex = -1;
			selectedId = null;
		}
	});

	$effect(() => {
		if (config.when && !config.when()) {
			selectedId = null;
			lastValidIndex = -1;
		}
	});

	beforeNavigate(() => {
		selectedId = null;
		lastValidIndex = -1;
	});

	function selectAndScroll(id: string | null): void {
		clearRowChildFocus();
		selectedId = id;
		if (id !== null) {
			queueMicrotask(() => scrollRowIntoView(id));
		}
	}

	function moveDown(): void {
		const items = config.getItems();
		if (items.length === 0) return;
		const idx = selectedIndex;
		const nextIdx = idx < 0 ? 0 : Math.min(idx + 1, items.length - 1);
		selectAndScroll(config.getId(items[nextIdx]));
	}

	function moveUp(): void {
		const items = config.getItems();
		if (items.length === 0) return;
		const idx = selectedIndex;
		const nextIdx = idx < 0 ? items.length - 1 : Math.max(idx - 1, 0);
		selectAndScroll(config.getId(items[nextIdx]));
	}

	function jumpFirst(): void {
		const items = config.getItems();
		if (items.length === 0) return;
		selectAndScroll(config.getId(items[0]));
	}

	function jumpLast(): void {
		const items = config.getItems();
		if (items.length === 0) return;
		selectAndScroll(config.getId(items[items.length - 1]));
	}

	function clear(): void {
		selectedId = null;
	}

	function select(id: string | null): void {
		clearRowChildFocus();
		selectedId = id;
	}

	function isSelected(id: string): boolean {
		return selectedId === id;
	}

	function openSelected(): void {
		if (selectedItem && config.onOpen) {
			config.onOpen(selectedItem);
		}
	}

	const isEnabled = () => (config.when ? config.when() : true);

	useShortcuts(
		{
			'list.next': {
				run: moveDown,
				when: () => isEnabled() && config.getItems().length > 0
			},
			'list.prev': {
				run: moveUp,
				when: () => isEnabled() && config.getItems().length > 0
			},
			'list.first': {
				run: jumpFirst,
				when: () => isEnabled() && config.getItems().length > 0
			},
			'list.last': {
				run: jumpLast,
				when: () => isEnabled() && config.getItems().length > 0
			},
			'list.open': {
				run: openSelected,
				when: () => isEnabled() && Boolean(config.onOpen) && selectedItem !== null
			},
			'list.clear': {
				run: clear,
				when: () => isEnabled() && selectedId !== null
			}
		},
		undefined
	);

	return {
		get selectedId() {
			return selectedId;
		},
		get selectedIndex() {
			return selectedIndex;
		},
		get selectedItem() {
			return selectedItem;
		},
		moveDown,
		moveUp,
		jumpFirst,
		jumpLast,
		clear,
		select,
		isSelected,
		openSelected
	};
}
