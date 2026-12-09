interface UndoToastEntry {
	id: string | number;
	trigger: () => Promise<void>;
}

class UndoToastStore {
	private stack = $state<UndoToastEntry[]>([]);
	private undoing = $state(false);

	get canUndo(): boolean {
		return this.stack.length > 0 && !this.undoing;
	}

	register(id: string | number, trigger: () => Promise<void>): void {
		this.stack = [...this.stack.filter((entry) => entry.id !== id), { id, trigger }];
	}

	clear(id?: string | number): void {
		if (id === undefined) {
			this.stack = [];
			return;
		}
		this.stack = this.stack.filter((entry) => entry.id !== id);
	}

	async triggerLatest(): Promise<boolean> {
		if (this.undoing) return false;
		const latest = this.stack[this.stack.length - 1];
		if (!latest) return false;
		this.undoing = true;
		try {
			await latest.trigger();
			return true;
		} finally {
			this.undoing = false;
		}
	}
}

export const undoToast = new UndoToastStore();
