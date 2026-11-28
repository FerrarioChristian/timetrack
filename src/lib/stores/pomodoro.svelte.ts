import { invalidateAll } from '$app/navigation';
import { toast } from 'svelte-sonner';
import type { FocusLevel } from '#lib/utils/focus.js';
import type { ActiveSessionView } from '#lib/server/services/session.service.js';
import type { CompactTodoRef } from '#lib/server/services/todo.service.js';
import { liveClock } from './clock.svelte.js';
import { timerFlow } from './timer-flow.svelte.js';

export type PomodoroStatus = 'idle' | 'running' | 'completed';

export interface OpenPomodoroOptions {
	focusLevel?: FocusLevel;
	openTodos?: CompactTodoRef[];
	defaultMinutes?: number;
}

class PomodoroStore {
	open = $state(false);
	activityId = $state<string | null>(null);
	activityName = $state<string>('');
	focusLevel = $state<FocusLevel>('HIGH');
	openTodos = $state<CompactTodoRef[]>([]);
	draftMinutes = $state(25);
	busy = $state(false);

	/** Active DB sessions that currently carry a Pomodoro countdown. */
	get activeSessions(): ActiveSessionView[] {
		return timerFlow.activeSessions.filter((s) => s.pomodoroEndAt !== null);
	}

	private get selectedSession(): ActiveSessionView | null {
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
		this.activityName = activityName;
		this.focusLevel = opts?.focusLevel ?? 'HIGH';
		this.openTodos = opts?.openTodos ?? [];
		if (!this.isTrackingActivity(activityId)) {
			this.draftMinutes = opts?.defaultMinutes ?? 25;
		}
		this.open = true;
	}

	setDuration(minutes: number) {
		if (this.status !== 'idle') return;
		this.draftMinutes = Math.max(1, Math.min(180, Math.round(minutes)));
	}

	async start() {
		if (!this.activityId || this.busy) return;
		const actId = this.activityId;
		const actName = this.activityName;
		const mins = this.draftMinutes;

		const alreadyRunning = timerFlow.activeSessions.some((s) => s.activityId === actId);
		if (alreadyRunning) {
			await this.updateRemote(actId, { durationMinutes: mins });
			this.open = false;
			return;
		}

		this.open = false;
		await timerFlow.requestStart({
			activityId: actId,
			activityName: actName,
			focusLevel: this.focusLevel,
			openTodos: this.openTodos,
			pomodoroMinutes: mins
		});
	}

	async extendMinutes(extraMinutes = 5) {
		if (!this.activityId || this.busy) return;
		await this.updateRemote(this.activityId, { extendMinutes: extraMinutes });
	}

	stopAndWrapUp() {
		if (!this.activityId) return;
		const actId = this.activityId;
		const actName = this.activityName;
		this.open = false;
		timerFlow.requestStopByActivityId(actId, actName);
	}

	async clearCountdown() {
		if (this.selectedSession && this.activityId) {
			await this.updateRemote(this.activityId, { clear: true });
		}
		this.open = false;
	}

	private async updateRemote(
		activityId: string,
		body: { durationMinutes?: number; extendMinutes?: number; clear?: boolean }
	) {
		this.busy = true;
		try {
			const res = await fetch(`/api/sessions/${activityId}/pomodoro`, {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify(body)
			});
			if (!res.ok) {
				toast.error('Could not update Pomodoro timer');
				return;
			}
			await invalidateAll();
		} finally {
			this.busy = false;
		}
	}
}

export const pomodoro = new PomodoroStore();
