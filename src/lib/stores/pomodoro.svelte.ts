import { invalidateAll } from '$app/navigation';
import { toast } from 'svelte-sonner';

export type PomodoroStatus = 'idle' | 'running' | 'paused' | 'completed';

class PomodoroStore {
	open = $state(false);
	activityId = $state<string | null>(null);
	activityName = $state<string>('');
	durationMinutes = $state(25);
	remainingSeconds = $state(25 * 60);
	elapsedSeconds = $state(0);
	status = $state<PomodoroStatus>('idle');
	startedAtIso = $state<string | null>(null);
	saving = $state(false);

	private timerId: ReturnType<typeof setInterval> | null = null;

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
		if (this.status === 'idle') {
			this.startedAtIso = new Date().toISOString();
			this.remainingSeconds = this.durationMinutes * 60;
			this.elapsedSeconds = 0;
		}
		this.status = 'running';
		this.startTick();
	}

	pause() {
		if (this.status !== 'running') return;
		this.status = 'paused';
		this.stopTick();
	}

	resume() {
		if (this.status !== 'paused') return;
		this.status = 'running';
		this.startTick();
	}

	reset() {
		this.stopTick();
		this.status = 'idle';
		this.remainingSeconds = this.durationMinutes * 60;
		this.elapsedSeconds = 0;
		this.startedAtIso = null;
	}

	cancel() {
		this.reset();
		this.activityId = null;
		this.activityName = '';
		this.open = false;
	}

	async saveSession() {
		if (!this.activityId || this.elapsedSeconds < 5 || this.saving) {
			return;
		}
		this.stopTick();
		this.saving = true;

		const endAt = new Date();
		const startAt = new Date(endAt.getTime() - this.elapsedSeconds * 1000);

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
			this.cancel();
			await invalidateAll();
		} finally {
			this.saving = false;
		}
	}

	private startTick() {
		this.stopTick();
		this.timerId = setInterval(() => {
			if (this.remainingSeconds > 0) {
				this.remainingSeconds -= 1;
				this.elapsedSeconds += 1;
			}
			if (this.remainingSeconds <= 0) {
				this.stopTick();
				this.status = 'completed';
				toast.success(`Pomodoro finished: ${this.activityName}`);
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
