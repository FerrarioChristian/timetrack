import { invalidateAll } from '$app/navigation';
import { page } from '$app/state';
import { toast } from 'svelte-sonner';
import { checkFocusCompatibility, type FocusLevel } from '#lib/utils/focus.js';
import type { ActiveSessionView } from '#lib/server/services/session.service.js';
import type { CompactTodoRef } from '#lib/server/services/todo.service.js';

export interface StartTimerRequest {
	activityId: string;
	activityName: string;
	focusLevel: FocusLevel;
	openTodos?: CompactTodoRef[];
	preselectedTodoId?: string | null;
	pomodoroMinutes?: number | null;
}

interface PendingStartPayload {
	activityId: string;
	activityName: string;
	focusLevel: FocusLevel;
	todoId?: string | null;
	newTodoTitle?: string | null;
	pomodoroMinutes?: number | null;
}

class TimerFlowStore {
	busy = $state(false);

	// Start with Todo picker
	startDialogOpen = $state(false);
	startRequest = $state<StartTimerRequest | null>(null);

	// Soft Focus Conflict dialog
	conflictDialogOpen = $state(false);
	pendingStart = $state<PendingStartPayload | null>(null);
	conflictingSessions = $state<ActiveSessionView[]>([]);
	conflictReason = $state<string | null>(null);

	// Stop Session Wrap-Up dialog
	wrapUpDialogOpen = $state(false);
	stoppingSession = $state<ActiveSessionView | null>(null);

	/** Live DB-backed active sessions directly from SvelteKit's reactive layout data. */
	get activeSessions(): ActiveSessionView[] {
		return (page.data.activeSessions as ActiveSessionView[] | undefined) ?? [];
	}

	async requestStart(req: StartTimerRequest) {
		if (this.busy) return;
		const openTodos = req.openTodos ?? [];
		if (openTodos.length > 0 && req.preselectedTodoId === undefined) {
			this.startRequest = req;
			this.startDialogOpen = true;
			return;
		}
		await this.proceedStart({
			activityId: req.activityId,
			activityName: req.activityName,
			focusLevel: req.focusLevel,
			todoId: req.preselectedTodoId ?? null,
			pomodoroMinutes: req.pomodoroMinutes ?? null
		});
	}

	async confirmStartSelection(selection: { todoId?: string | null; newTodoTitle?: string | null }) {
		if (!this.startRequest) return;
		const req = this.startRequest;
		this.startDialogOpen = false;
		this.startRequest = null;
		await this.proceedStart({
			activityId: req.activityId,
			activityName: req.activityName,
			focusLevel: req.focusLevel,
			todoId: selection.todoId ?? null,
			newTodoTitle: selection.newTodoTitle ?? null,
			pomodoroMinutes: req.pomodoroMinutes ?? null
		});
	}

	private async proceedStart(payload: PendingStartPayload) {
		const compat = checkFocusCompatibility(
			this.activeSessions,
			payload.focusLevel,
			payload.activityId
		);
		if (!compat.compatible) {
			this.pendingStart = payload;
			this.conflictingSessions = compat.conflicting;
			this.conflictReason = compat.reason;
			this.conflictDialogOpen = true;
			return;
		}

		await this.executeStart(payload, []);
	}

	async resolveConflict(mode: 'stop_conflicting' | 'run_both') {
		if (!this.pendingStart) return;
		const payload = this.pendingStart;
		const stopIds =
			mode === 'stop_conflicting' ? this.conflictingSessions.map((s) => s.activityId) : [];
		this.conflictDialogOpen = false;
		this.pendingStart = null;
		this.conflictingSessions = [];
		this.conflictReason = null;

		await this.executeStart(payload, stopIds);
	}

	cancelConflict() {
		this.conflictDialogOpen = false;
		this.pendingStart = null;
		this.conflictingSessions = [];
		this.conflictReason = null;
	}

	private async executeStart(payload: PendingStartPayload, stopActivityIds: string[]) {
		if (this.busy) return;
		this.busy = true;
		try {
			const res = await fetch('/api/sessions/start', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({
					activityId: payload.activityId,
					todoId: payload.todoId ?? null,
					newTodoTitle: payload.newTodoTitle ?? null,
					stopActivityIds,
					pomodoroMinutes: payload.pomodoroMinutes ?? null
				})
			});
			if (res.ok) {
				toast.success(`Tracking ${payload.activityName}`);
				await invalidateAll();
			} else {
				const err = await res.json().catch(() => ({}));
				toast.error(String(err.error ?? 'Could not start session'));
			}
		} finally {
			this.busy = false;
		}
	}

	requestStop(session: ActiveSessionView) {
		this.stoppingSession = session;
		this.wrapUpDialogOpen = true;
	}

	requestStopByActivityId(activityId: string, fallbackName: string) {
		const found = this.activeSessions.find((s) => s.activityId === activityId);
		if (found) {
			this.requestStop(found);
			return;
		}
		this.requestStop({
			id: activityId,
			activityId,
			activityName: fallbackName,
			categoryName: null,
			categoryColor: 'slate',
			focusLevel: 'HIGH',
			todoId: null,
			todoTitle: null,
			startAt: new Date().toISOString(),
			pomodoroDurationMinutes: null,
			pomodoroEndAt: null
		});
	}

	async confirmStop(opts?: {
		notes?: string | null;
		markTodoDone?: boolean;
		nextTodoTitle?: string | null;
		nextTodoPlannedDate?: string | null;
		nextTodoEstimatedMinutes?: number | null;
	}) {
		if (!this.stoppingSession || this.busy) return;
		const session = this.stoppingSession;
		this.busy = true;
		try {
			const res = await fetch(`/api/sessions/${session.activityId}/stop`, {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify(opts ?? {})
			});
			if (res.ok) {
				toast.success(`Stopped ${session.activityName}`);
				this.wrapUpDialogOpen = false;
				this.stoppingSession = null;
				await invalidateAll();
			} else {
				toast.error('Could not stop session');
			}
		} finally {
			this.busy = false;
		}
	}
}

export const timerFlow = new TimerFlowStore();
