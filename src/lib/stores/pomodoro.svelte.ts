import { toast } from 'svelte-sonner';
import type { FocusLevel } from '#lib/utils/focus.js';
import type { ActiveSessionView } from '#lib/server/services/session.service.js';
import type { CompactTodoRef } from '#lib/server/services/todo.service.js';
import { timerFlow } from './timer-flow.svelte.js';

export type PomodoroStatus = 'idle' | 'running' | 'completed';

const isBrowser = typeof window !== 'undefined';
const STORAGE_KEY = 'timetrack:pomodoro:v2';

interface PersistedPomodoro {
	activityId: string;
	activityName: string;
	durationMinutes: number;
	targetEndAtMs: number;
	status: Exclude<PomodoroStatus, 'idle'>;
}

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
	durationMinutes = $state(25);
	remainingSeconds = $state(25 * 60);
	status = $state<PomodoroStatus>('idle');
	targetEndAtMs = $state<number | null>(null);

	private pendingArm: { activityId: string; activityName: string; durationMinutes: number } | null =
		null;
	private timerId: ReturnType<typeof setInterval> | null = null;
	private hydrated = false;

	get isActive(): boolean {
		return this.status === 'running' || this.status === 'completed';
	}

	get totalSeconds(): number {
		return this.durationMinutes * 60;
	}

	get progressPercent(): number {
		const total = this.totalSeconds;
		if (total <= 0) return 0;
		return Math.min(100, Math.round(((total - this.remainingSeconds) / total) * 100));
	}

	isTrackingActivity(activityId: string): boolean {
		return this.isActive && this.activityId === activityId;
	}

	hydrate() {
		if (!isBrowser || this.hydrated) return;
		this.hydrated = true;

		try {
			const raw = localStorage.getItem(STORAGE_KEY);
			if (!raw) return;
			const saved = JSON.parse(raw) as Partial<PersistedPomodoro>;
			if (
				!saved.activityId ||
				!saved.activityName ||
				!saved.durationMinutes ||
				!saved.targetEndAtMs
			) {
				localStorage.removeItem(STORAGE_KEY);
				return;
			}

			this.activityId = saved.activityId;
			this.activityName = saved.activityName;
			this.durationMinutes = saved.durationMinutes;
			this.targetEndAtMs = saved.targetEndAtMs;
			this.status = saved.status ?? 'running';

			if (this.status === 'running') {
				this.syncRunningFromClock();
				if (this.status === 'running') {
					this.startTick();
				} else if (this.status === 'completed') {
					this.open = true;
				}
			} else {
				this.remainingSeconds = 0;
			}
		} catch {
			localStorage.removeItem(STORAGE_KEY);
		}
	}

	syncActiveSessions(sessions: ActiveSessionView[]) {
		// If user just started a Pomodoro via timerFlow, arm the countdown once the DB session is live
		if (this.pendingArm) {
			const pending = this.pendingArm;
			const matched = sessions.find((s) => s.activityId === pending.activityId);
			if (matched) {
				this.pendingArm = null;
				this.activateCountdown(pending.activityId, pending.activityName, pending.durationMinutes);
				return;
			}
		}

		// If the active DB session was stopped externally (e.g. from Currently tracking), clear countdown
		if (this.isActive && this.activityId) {
			const stillRunning = sessions.some((s) => s.activityId === this.activityId);
			if (!stillRunning) {
				this.clearCountdown();
			}
		}
	}

	onSessionStopped(activityId: string) {
		if (this.activityId === activityId) {
			this.clearCountdown();
		}
		if (this.pendingArm?.activityId === activityId) {
			this.pendingArm = null;
		}
	}

	private persist() {
		if (!isBrowser) return;
		if (this.status === 'idle' || !this.activityId || this.targetEndAtMs === null) {
			localStorage.removeItem(STORAGE_KEY);
			return;
		}

		const payload: PersistedPomodoro = {
			activityId: this.activityId,
			activityName: this.activityName,
			durationMinutes: this.durationMinutes,
			targetEndAtMs: this.targetEndAtMs,
			status: this.status
		};
		localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
	}

	private syncRunningFromClock() {
		if (this.targetEndAtMs === null) return;
		const rem = Math.max(0, Math.ceil((this.targetEndAtMs - Date.now()) / 1000));
		this.remainingSeconds = rem;

		if (rem <= 0) {
			this.stopTick();
			this.status = 'completed';
			this.persist();
			toast.success(`Pomodoro block finished: ${this.activityName}`);
			this.open = true;
		}
	}

	openForActivity(activityId: string, activityName: string, opts?: OpenPomodoroOptions) {
		const defaultMinutes = opts?.defaultMinutes ?? 25;

		// If this activity already has a live DB session, attach countdown to it without resetting active countdowns
		if (this.isActive && this.activityId === activityId) {
			this.open = true;
			return;
		}

		if (this.status === 'idle') {
			this.activityId = activityId;
			this.activityName = activityName;
			this.focusLevel = opts?.focusLevel ?? 'HIGH';
			this.openTodos = opts?.openTodos ?? [];
			this.durationMinutes = defaultMinutes;
			this.remainingSeconds = defaultMinutes * 60;
		}
		this.open = true;
	}

	setDuration(minutes: number) {
		if (this.status !== 'idle') return;
		const clamped = Math.max(1, Math.min(180, Math.round(minutes)));
		this.durationMinutes = clamped;
		this.remainingSeconds = clamped * 60;
	}

	async start() {
		if (!this.activityId) return;
		const actId = this.activityId;
		const actName = this.activityName;
		const mins = this.durationMinutes;

		// If the activity already has a running DB session, just attach the countdown directly
		const alreadyRunning = timerFlow.activeSessions.some((s) => s.activityId === actId);
		if (alreadyRunning) {
			this.activateCountdown(actId, actName, mins);
			return;
		}

		// Otherwise start a real DB session via timerFlow (respects Todo picker & Focus Conflicts!)
		this.pendingArm = { activityId: actId, activityName: actName, durationMinutes: mins };
		this.open = false;
		await timerFlow.requestStart({
			activityId: actId,
			activityName: actName,
			focusLevel: this.focusLevel,
			openTodos: this.openTodos
		});
	}

	private activateCountdown(activityId: string, activityName: string, durationMinutes: number) {
		this.activityId = activityId;
		this.activityName = activityName;
		this.durationMinutes = durationMinutes;
		this.remainingSeconds = durationMinutes * 60;
		this.targetEndAtMs = Date.now() + durationMinutes * 60 * 1000;
		this.status = 'running';
		this.persist();
		this.startTick();
	}

	extendMinutes(extraMinutes = 5) {
		if (!this.activityId) return;
		const extraSec = extraMinutes * 60;
		this.durationMinutes += extraMinutes;
		this.targetEndAtMs = Date.now() + (this.remainingSeconds + extraSec) * 1000;
		this.remainingSeconds += extraSec;
		this.status = 'running';
		this.persist();
		this.startTick();
	}

	stopAndWrapUp() {
		if (!this.activityId) return;
		const actId = this.activityId;
		const actName = this.activityName;
		this.open = false;
		timerFlow.requestStopByActivityId(actId, actName);
	}

	clearCountdown() {
		this.stopTick();
		this.status = 'idle';
		this.remainingSeconds = this.durationMinutes * 60;
		this.targetEndAtMs = null;
		this.pendingArm = null;
		this.open = false;
		if (isBrowser) {
			localStorage.removeItem(STORAGE_KEY);
		}
	}

	private startTick() {
		this.stopTick();
		this.timerId = setInterval(() => {
			if (this.status === 'running') {
				this.syncRunningFromClock();
			}
		}, 1000);
	}

	private stopTick() {
		if (this.timerId !== null) {
			clearInterval(this.timerId);
			this.timerId = null;
		}
	}
}

export const pomodoro = new PomodoroStore();
