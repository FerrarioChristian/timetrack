import { invalidateAll } from '$app/navigation';
import { toast } from 'svelte-sonner';

const isBrowser = typeof window !== 'undefined';

export type PomodoroStatus = 'idle' | 'running' | 'paused' | 'completed';

const STORAGE_KEY = 'timetrack:pomodoro:v1';

interface PersistedPomodoro {
	activityId: string;
	activityName: string;
	durationMinutes: number;
	status: Exclude<PomodoroStatus, 'idle'>;
	startedAtMs: number;
	targetEndAtMs: number | null;
	elapsedSeconds: number;
	remainingSeconds: number;
}

class PomodoroStore {
	open = $state(false);
	activityId = $state<string | null>(null);
	activityName = $state<string>('');
	durationMinutes = $state(25);
	remainingSeconds = $state(25 * 60);
	elapsedSeconds = $state(0);
	status = $state<PomodoroStatus>('idle');
	startedAtMs = $state<number | null>(null);
	targetEndAtMs = $state<number | null>(null);
	saving = $state(false);

	private timerId: ReturnType<typeof setInterval> | null = null;
	private hydrated = false;

	get isActive(): boolean {
		return this.status === 'running' || this.status === 'paused' || this.status === 'completed';
	}

	get totalSeconds(): number {
		return this.durationMinutes * 60;
	}

	get progressPercent(): number {
		const total = this.totalSeconds;
		if (total <= 0) return 0;
		return Math.min(100, Math.round(((total - this.remainingSeconds) / total) * 100));
	}

	hydrate() {
		if (!isBrowser || this.hydrated) return;
		this.hydrated = true;

		try {
			const raw = localStorage.getItem(STORAGE_KEY);
			if (!raw) return;
			const saved = JSON.parse(raw) as Partial<PersistedPomodoro>;
			if (!saved.activityId || !saved.activityName || !saved.status || !saved.durationMinutes) {
				localStorage.removeItem(STORAGE_KEY);
				return;
			}

			this.activityId = saved.activityId;
			this.activityName = saved.activityName;
			this.durationMinutes = saved.durationMinutes;
			this.startedAtMs = saved.startedAtMs ?? Date.now();
			this.targetEndAtMs = saved.targetEndAtMs ?? null;
			this.status = saved.status;

			if (saved.status === 'running' && this.targetEndAtMs !== null) {
				this.syncRunningFromClock();
				if (this.status === 'running') {
					this.startTick();
				} else if (this.status === 'completed') {
					this.open = true;
				}
			} else {
				this.remainingSeconds = saved.remainingSeconds ?? 0;
				this.elapsedSeconds = saved.elapsedSeconds ?? 0;
			}
		} catch {
			localStorage.removeItem(STORAGE_KEY);
		}
	}

	private persist() {
		if (!isBrowser) return;
		if (this.status === 'idle' || !this.activityId) {
			localStorage.removeItem(STORAGE_KEY);
			return;
		}

		const payload: PersistedPomodoro = {
			activityId: this.activityId,
			activityName: this.activityName,
			durationMinutes: this.durationMinutes,
			status: this.status,
			startedAtMs: this.startedAtMs ?? Date.now(),
			targetEndAtMs: this.targetEndAtMs,
			elapsedSeconds: this.elapsedSeconds,
			remainingSeconds: this.remainingSeconds
		};
		localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
	}

	private syncRunningFromClock() {
		if (this.targetEndAtMs === null) return;
		const total = this.totalSeconds;
		const rem = Math.max(0, Math.ceil((this.targetEndAtMs - Date.now()) / 1000));
		this.remainingSeconds = rem;
		this.elapsedSeconds = Math.max(0, Math.min(total, total - rem));

		if (rem <= 0) {
			this.stopTick();
			this.status = 'completed';
			this.targetEndAtMs = null;
			this.persist();
			toast.success(`Pomodoro finished: ${this.activityName}`);
		}
	}

	openForActivity(activityId: string, activityName: string, defaultMinutes = 25) {
		if (this.activityId !== activityId && this.status === 'idle') {
			this.activityId = activityId;
			this.activityName = activityName;
			this.durationMinutes = defaultMinutes;
			this.remainingSeconds = defaultMinutes * 60;
			this.elapsedSeconds = 0;
		} else if (!this.activityId) {
			this.activityId = activityId;
			this.activityName = activityName;
		}
		this.open = true;
	}

	setDuration(minutes: number) {
		if (this.status !== 'idle') return;
		const clamped = Math.max(1, Math.min(180, Math.round(minutes)));
		this.durationMinutes = clamped;
		this.remainingSeconds = clamped * 60;
		this.elapsedSeconds = 0;
	}

	start() {
		if (!this.activityId) return;
		const now = Date.now();
		if (this.status === 'idle') {
			this.startedAtMs = now;
			this.remainingSeconds = this.durationMinutes * 60;
			this.elapsedSeconds = 0;
		}
		this.targetEndAtMs = now + this.remainingSeconds * 1000;
		this.status = 'running';
		this.persist();
		this.startTick();
	}

	pause() {
		if (this.status !== 'running') return;
		this.syncRunningFromClock();
		if (this.status !== 'running') return;
		this.status = 'paused';
		this.targetEndAtMs = null;
		this.stopTick();
		this.persist();
	}

	resume() {
		if (this.status !== 'paused') return;
		this.targetEndAtMs = Date.now() + this.remainingSeconds * 1000;
		this.status = 'running';
		this.persist();
		this.startTick();
	}

	reset() {
		this.stopTick();
		this.status = 'idle';
		this.remainingSeconds = this.durationMinutes * 60;
		this.elapsedSeconds = 0;
		this.startedAtMs = null;
		this.targetEndAtMs = null;
		this.persist();
	}

	discard() {
		this.reset();
		this.activityId = null;
		this.activityName = '';
		this.open = false;
	}

	async saveSession() {
		if (!this.activityId || this.elapsedSeconds < 1 || this.saving) {
			return;
		}
		if (this.status === 'running') {
			this.syncRunningFromClock();
		}
		this.stopTick();
		this.saving = true;

		const endAt = new Date();
		const safeElapsed = Math.max(1, this.elapsedSeconds);
		const startAt = new Date(endAt.getTime() - safeElapsed * 1000);

		try {
			const res = await fetch('/api/sessions/manual', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({
					activityId: this.activityId,
					startAt: startAt.toISOString(),
					endAt: endAt.toISOString(),
					notes: `Pomodoro (${this.durationMinutes}m block)`
				})
			});

			if (!res.ok) {
				toast.error('Failed to save Pomodoro session');
				return;
			}

			toast.success(`Saved Pomodoro session for ${this.activityName}`);
			this.discard();
			await invalidateAll();
		} finally {
			this.saving = false;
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
