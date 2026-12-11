import { invalidateAll } from '$app/navigation';
import { toast } from 'svelte-sonner';
import * as m from '#lib/paraglide/messages.js';
import type { FocusLevel } from '#lib/utils/focus.js';
import type { ActiveSessionView } from '#lib/server/services/session.service.js';
import type { CompactTodoRef } from '#lib/server/services/todo.service.js';
import { liveClock } from './clock.svelte.js';
import { timerFlow } from './timer-flow.svelte.js';

export type PomodoroStatus = 'idle' | 'running' | 'completed';

export interface OpenPomodoroOptions {
	focusLevel?: FocusLevel;
	openTodos?: CompactTodoRef[];
	preselectedTodoId?: string | null;
	defaultMinutes?: number;
}

export interface DirectPomodoroTarget {
	activityId?: string | null;
	planItemId?: string | null;
	activityName: string;
	focusLevel: FocusLevel;
	openTodos?: CompactTodoRef[];
	preselectedTodoId?: string | null;
	defaultMinutes?: number;
}

class PomodoroStore {
	open = $state(false);
	activityId = $state<string | null>(null);
	planItemId = $state<string | null>(null);
	activityName = $state<string>('');
	focusLevel = $state<FocusLevel>('HIGH');
	openTodos = $state<CompactTodoRef[]>([]);
	preselectedTodoId = $state<string | null | undefined>(undefined);
	draftMinutes = $state(25);
	busy = $state(false);

	/** Active DB sessions that currently carry a Pomodoro countdown. */
	get activeSessions(): ActiveSessionView[] {
		return timerFlow.activeSessions.filter((s) => s.pomodoroEndAt !== null);
	}

	private get selectedTargetId(): string | null {
		return this.planItemId ?? this.activityId;
	}

	private get selectedSession(): ActiveSessionView | null {
		if (this.planItemId) {
			return this.activeSessions.find((s) => s.planItemId === this.planItemId) ?? null;
		}
		if (!this.activityId) return null;
		return this.activeSessions.find((s) => s.activityId === this.activityId) ?? null;
	}

	get status(): PomodoroStatus {
		const sess = this.selectedSession;
		if (!sess?.pomodoroEndAt) return 'idle';
		return new Date(sess.pomodoroEndAt).getTime() > liveClock.nowMs ? 'running' : 'completed';
	}

	get durationMinutes(): number {
		return this.selectedSession?.pomodoroDurationMinutes ?? this.draftMinutes;
	}

	get totalSeconds(): number {
		return Math.max(1, this.durationMinutes) * 60;
	}

	get remainingSeconds(): number {
		const sess = this.selectedSession;
		if (!sess?.pomodoroEndAt) return this.draftMinutes * 60;
		return Math.max(
			0,
			Math.ceil((new Date(sess.pomodoroEndAt).getTime() - liveClock.nowMs) / 1000)
		);
	}

	get progressPercent(): number {
		const total = this.totalSeconds;
		return Math.min(100, Math.round(((total - this.remainingSeconds) / total) * 100));
	}

	isTrackingActivity(activityId: string): boolean {
		return this.activeSessions.some((s) => s.activityId === activityId);
	}

	getRemainingForActivity(activityId: string, nowMs = liveClock.nowMs): number {
		const sess = this.activeSessions.find((s) => s.activityId === activityId);
		if (!sess?.pomodoroEndAt) return 0;
		return Math.max(0, Math.ceil((new Date(sess.pomodoroEndAt).getTime() - nowMs) / 1000));
	}

	openForActivity(activityId: string, activityName: string, opts?: OpenPomodoroOptions) {
		this.activityId = activityId;
		this.planItemId = null;
		this.activityName = activityName;
		this.focusLevel = opts?.focusLevel ?? 'HIGH';
		this.openTodos = opts?.openTodos ?? [];
		this.preselectedTodoId = opts?.preselectedTodoId;
		if (!this.isTrackingActivity(activityId)) {
			this.draftMinutes = opts?.defaultMinutes ?? 25;
		}
		this.open = true;
	}

	openForPlanItem(
		planItemId: string,
		title: string,
		opts?: { activityId?: string | null; focusLevel?: FocusLevel; defaultMinutes?: number }
	) {
		this.planItemId = planItemId;
		this.activityId = opts?.activityId ?? null;
		this.activityName = title;
		this.focusLevel = opts?.focusLevel ?? 'HIGH';
		this.openTodos = [];
		this.preselectedTodoId = undefined;
		if (!this.activeSessions.some((s) => s.planItemId === planItemId)) {
			this.draftMinutes = opts?.defaultMinutes ?? 25;
		}
		this.open = true;
	}

	/**
	 * Opens the Pomodoro countdown dialog for an Activity, Todo, or Plan Item (using a 25m
	 * Pomodoro default if idle, or displaying the live countdown if already running).
	 */
	async startDirect(target: DirectPomodoroTarget) {
		if (target.planItemId) {
			this.openForPlanItem(target.planItemId, target.activityName, {
				activityId: target.activityId,
				focusLevel: target.focusLevel,
				defaultMinutes: 25
			});
			return;
		}

		if (target.activityId) {
			this.openForActivity(target.activityId, target.activityName, {
				focusLevel: target.focusLevel,
				openTodos: target.openTodos,
				preselectedTodoId: target.preselectedTodoId,
				defaultMinutes: 25
			});
		}
	}

	setDuration(minutes: number) {
		if (this.status !== 'idle') return;
		this.draftMinutes = Math.max(1, Math.min(180, Math.round(minutes)));
	}

	async start() {
		const targetId = this.selectedTargetId;
		if (!targetId || this.busy) return;
		const actId = this.activityId;
		const planId = this.planItemId;
		const actName = this.activityName;
		const mins = this.draftMinutes;

		const alreadyRunning = timerFlow.activeSessions.some((s) =>
			planId ? s.planItemId === planId : Boolean(actId && s.activityId === actId)
		);
		if (alreadyRunning) {
			await this.updateRemote(targetId, { durationMinutes: mins });
			this.open = false;
			return;
		}

		this.open = false;
		if (planId) {
			await timerFlow.requestStartPlanItem({
				planItemId: planId,
				activityId: actId,
				title: actName,
				focusLevel: this.focusLevel,
				pomodoroMinutes: mins
			});
		} else if (actId) {
			await timerFlow.requestStart({
				activityId: actId,
				activityName: actName,
				focusLevel: this.focusLevel,
				openTodos: this.openTodos,
				preselectedTodoId: this.preselectedTodoId,
				pomodoroMinutes: mins
			});
		}
	}

	async extendMinutes(extraMinutes = 5) {
		const targetId = this.selectedTargetId;
		if (!targetId || this.busy) return;
		await this.updateRemote(targetId, { extendMinutes: extraMinutes });
	}

	stopAndWrapUp() {
		const actName = this.activityName;
		if (this.planItemId) {
			const pId = this.planItemId;
			this.open = false;
			timerFlow.requestStopByPlanItemId(pId, actName);
			return;
		}
		if (!this.activityId) return;
		const actId = this.activityId;
		this.open = false;
		timerFlow.requestStopByActivityId(actId, actName);
	}

	async clearCountdown() {
		const targetId = this.selectedTargetId;
		if (this.selectedSession && targetId) {
			await this.updateRemote(targetId, { clear: true });
		}
		this.open = false;
	}

	private async updateRemote(
		targetId: string,
		body: { durationMinutes?: number; extendMinutes?: number; clear?: boolean }
	): Promise<boolean> {
		this.busy = true;
		try {
			const res = await fetch(`/api/sessions/${targetId}/pomodoro`, {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify(body)
			});
			if (!res.ok) {
				toast.error(m.pomodoro_update_error());
				return false;
			}
			await invalidateAll();
			return true;
		} finally {
			this.busy = false;
		}
	}
}

export const pomodoro = new PomodoroStore();
