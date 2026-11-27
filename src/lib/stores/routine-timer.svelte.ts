import { invalidateAll } from '$app/navigation';
import { toast } from 'svelte-sonner';
import type { FocusLevel } from '#lib/utils/focus.js';
import { postJson, toastWithUndo } from '#lib/utils/toast.js';
import type { RoutineView } from '#lib/server/services/routine.service.js';

export type RoutineTimerMode = 'stopwatch' | 'countdown';
export type RoutineTimerStatus = 'running' | 'paused' | 'completed';

export interface RoutineTimerRoutineMeta {
	id: string;
	name: string;
	sessionGroup: string;
	description: string | null;
	focusLevel: FocusLevel;
	categoryName: string | null;
	categoryColor: string;
	estimatedMinutes: number;
	activityId: string | null;
	activityName: string | null;
	checklistItems: Array<{ id: string; label: string; sortOrder: number }>;
}

export interface ActiveRoutineTimer {
	routineId: string;
	routineName: string;
	sessionGroup: string;
	description: string | null;
	focusLevel: FocusLevel;
	categoryName: string | null;
	categoryColor: string;
	estimatedMinutes: number;
	targetSeconds: number;
	activityId: string | null;
	activityName: string | null;
	checklistItems: Array<{ id: string; label: string; sortOrder: number }>;
	checkedMap: Record<string, boolean>;
	mode: RoutineTimerMode;
	status: RoutineTimerStatus;
	accumulatedSeconds: number;
	segmentStartedAtMs: number | null;
}

const isBrowser = typeof window !== 'undefined';
const STORAGE_KEY_PREFIX = 'timetrack:routine-timers:v1';

function toMeta(routine: RoutineView | RoutineTimerRoutineMeta): RoutineTimerRoutineMeta {
	return {
		id: routine.id,
		name: routine.name,
		sessionGroup: routine.sessionGroup,
		description: routine.description,
		focusLevel: routine.focusLevel,
		categoryName: routine.categoryName,
		categoryColor: routine.categoryColor,
		estimatedMinutes: routine.estimatedMinutes,
		activityId: routine.activityId,
		activityName: routine.activityName,
		checklistItems: routine.checklistItems.map((c) => ({
			id: c.id,
			label: c.label,
			sortOrder: c.sortOrder
		}))
	};
}

class RoutineTimerStore {
	open = $state(false);
	activeTimers = $state<ActiveRoutineTimer[]>([]);
	/** Currently focused routine in the dialog (may be an unstarted draft or an active timer). */
	selectedRoutineId = $state<string | null>(null);
	draftRoutine = $state<RoutineTimerRoutineMeta | null>(null);
	draftMode = $state<RoutineTimerMode>('stopwatch');
	draftCheckedMap = $state<Record<string, boolean>>({});
	completingId = $state<string | null>(null);
	nowMs = $state(Date.now());

	private tickId: ReturnType<typeof setInterval> | null = null;
	private hydratedUserId: string | null = null;

	private get storageKey(): string {
		return this.hydratedUserId
			? `${STORAGE_KEY_PREFIX}:${this.hydratedUserId}`
			: STORAGE_KEY_PREFIX;
	}

	get selectedActiveTimer(): ActiveRoutineTimer | null {
		if (!this.selectedRoutineId) return null;
		return this.activeTimers.find((t) => t.routineId === this.selectedRoutineId) ?? null;
	}

	get dialogRoutine(): RoutineTimerRoutineMeta | null {
		const active = this.selectedActiveTimer;
		if (active) {
			return {
				id: active.routineId,
				name: active.routineName,
				sessionGroup: active.sessionGroup,
				description: active.description,
				focusLevel: active.focusLevel,
				categoryName: active.categoryName,
				categoryColor: active.categoryColor,
				estimatedMinutes: active.estimatedMinutes,
				activityId: active.activityId,
				activityName: active.activityName,
				checklistItems: active.checklistItems
			};
		}
		return this.draftRoutine;
	}

	get hasRunningTimers(): boolean {
		return this.activeTimers.some((t) => t.status === 'running');
	}

	getTimer(routineId: string): ActiveRoutineTimer | null {
		return this.activeTimers.find((t) => t.routineId === routineId) ?? null;
	}

	isTracking(routineId: string): boolean {
		return this.activeTimers.some((t) => t.routineId === routineId);
	}

	getElapsedSeconds(timer: ActiveRoutineTimer, referenceNowMs = this.nowMs): number {
		const live =
			timer.status === 'running' && timer.segmentStartedAtMs !== null
				? Math.max(0, Math.floor((referenceNowMs - timer.segmentStartedAtMs) / 1000))
				: 0;
		const raw = timer.accumulatedSeconds + live;
		if (timer.mode === 'countdown' && timer.status === 'completed') {
			return Math.max(raw, timer.targetSeconds);
		}
		return raw;
	}

	getRemainingSeconds(timer: ActiveRoutineTimer, referenceNowMs = this.nowMs): number {
		return Math.max(0, timer.targetSeconds - this.getElapsedSeconds(timer, referenceNowMs));
	}

	getDisplaySeconds(timer: ActiveRoutineTimer, referenceNowMs = this.nowMs): number {
		return timer.mode === 'countdown'
			? this.getRemainingSeconds(timer, referenceNowMs)
			: this.getElapsedSeconds(timer, referenceNowMs);
	}

	hydrate(userId?: string | null) {
		if (!isBrowser) return;
		const normalizedUserId = userId ?? null;
		if (this.hydratedUserId === normalizedUserId && this.hydratedUserId !== null) return;
		this.hydratedUserId = normalizedUserId;
		this.activeTimers = [];
		this.selectedRoutineId = null;
		this.draftRoutine = null;
		this.open = false;
		this.ensureTicker();

		try {
			const raw = localStorage.getItem(this.storageKey);
			if (!raw) return;
			const parsed = JSON.parse(raw);
			if (!Array.isArray(parsed)) {
				localStorage.removeItem(this.storageKey);
				return;
			}

			const restored: ActiveRoutineTimer[] = [];
			for (const entry of parsed) {
				if (
					entry &&
					typeof entry.routineId === 'string' &&
					typeof entry.routineName === 'string' &&
					typeof entry.estimatedMinutes === 'number' &&
					(entry.mode === 'stopwatch' || entry.mode === 'countdown') &&
					(entry.status === 'running' || entry.status === 'paused' || entry.status === 'completed')
				) {
					restored.push({
						routineId: entry.routineId,
						routineName: entry.routineName,
						sessionGroup:
							typeof entry.sessionGroup === 'string' ? entry.sessionGroup : 'Standalone',
						description: typeof entry.description === 'string' ? entry.description : null,
						focusLevel: entry.focusLevel ?? 'LOW',
						categoryName: typeof entry.categoryName === 'string' ? entry.categoryName : null,
						categoryColor: typeof entry.categoryColor === 'string' ? entry.categoryColor : 'slate',
						estimatedMinutes: entry.estimatedMinutes,
						targetSeconds:
							typeof entry.targetSeconds === 'number' && entry.targetSeconds > 0
								? entry.targetSeconds
								: Math.max(1, entry.estimatedMinutes) * 60,
						activityId: typeof entry.activityId === 'string' ? entry.activityId : null,
						activityName: typeof entry.activityName === 'string' ? entry.activityName : null,
						checklistItems: Array.isArray(entry.checklistItems) ? entry.checklistItems : [],
						checkedMap:
							entry.checkedMap && typeof entry.checkedMap === 'object' ? entry.checkedMap : {},
						mode: entry.mode,
						status: entry.status,
						accumulatedSeconds:
							typeof entry.accumulatedSeconds === 'number' && entry.accumulatedSeconds >= 0
								? entry.accumulatedSeconds
								: 0,
						segmentStartedAtMs:
							typeof entry.segmentStartedAtMs === 'number' ? entry.segmentStartedAtMs : null
					});
				}
			}

			this.activeTimers = restored;
			this.syncClock(false);
			this.ensureTicker();
		} catch {
			localStorage.removeItem(this.storageKey);
		}
	}

	private persist() {
		if (!isBrowser) return;
		if (this.activeTimers.length === 0) {
			localStorage.removeItem(this.storageKey);
			return;
		}
		try {
			localStorage.setItem(this.storageKey, JSON.stringify(this.activeTimers));
		} catch {
			// Ignore quota errors
		}
	}

	private ensureTicker() {
		if (!isBrowser) return;
		if (this.hasRunningTimers) {
			if (this.tickId === null) {
				this.nowMs = Date.now();
				this.tickId = setInterval(() => {
					this.syncClock(true);
				}, 1000);
			}
		} else if (this.tickId !== null) {
			clearInterval(this.tickId);
			this.tickId = null;
		}
	}

	private syncClock(notifyOnComplete: boolean) {
		const now = Date.now();
		this.nowMs = now;
		let mutated = false;
		let newlyCompletedId: string | null = null;
		let newlyCompletedName: string | null = null;

		for (const timer of this.activeTimers) {
			if (timer.status === 'running' && timer.mode === 'countdown') {
				const elapsed = this.getElapsedSeconds(timer, now);
				if (elapsed >= timer.targetSeconds) {
					timer.accumulatedSeconds = elapsed;
					timer.segmentStartedAtMs = null;
					timer.status = 'completed';
					mutated = true;
					newlyCompletedId = timer.routineId;
					newlyCompletedName = timer.routineName;
				}
			}
		}

		if (mutated) {
			this.persist();
			this.ensureTicker();
			if (notifyOnComplete && newlyCompletedId && newlyCompletedName) {
				toast.success(`Countdown finished: ${newlyCompletedName}`);
				this.selectedRoutineId = newlyCompletedId;
				this.open = true;
			}
		}
	}

	openForRoutine(routine: RoutineView | RoutineTimerRoutineMeta) {
		const meta = toMeta(routine);
		const existing = this.getTimer(meta.id);
		if (existing) {
			// Refresh metadata in case routine was edited, but NEVER reset elapsed time or checklist
			existing.routineName = meta.name;
			existing.sessionGroup = meta.sessionGroup;
			existing.description = meta.description;
			existing.focusLevel = meta.focusLevel;
			existing.categoryName = meta.categoryName;
			existing.categoryColor = meta.categoryColor;
			existing.estimatedMinutes = meta.estimatedMinutes;
			existing.activityId = meta.activityId;
			existing.activityName = meta.activityName;
			existing.checklistItems = meta.checklistItems;
			this.selectedRoutineId = meta.id;
			this.draftRoutine = null;
			this.persist();
			this.open = true;
			return;
		}

		this.selectedRoutineId = meta.id;
		this.draftRoutine = meta;
		this.draftMode = 'stopwatch';
		this.draftCheckedMap = {};
		this.open = true;
	}

	openActiveById(routineId: string) {
		const existing = this.getTimer(routineId);
		if (!existing) return;
		this.selectedRoutineId = routineId;
		this.draftRoutine = null;
		this.open = true;
	}

	setMode(mode: RoutineTimerMode) {
		const active = this.selectedActiveTimer;
		if (!active) {
			this.draftMode = mode;
			return;
		}
		if (active.mode === mode) return;
		const now = Date.now();
		this.nowMs = now;
		const elapsed = this.getElapsedSeconds(active, now);
		active.mode = mode;
		if (mode === 'countdown' && elapsed >= active.targetSeconds) {
			active.accumulatedSeconds = elapsed;
			active.segmentStartedAtMs = null;
			active.status = 'completed';
		} else if (mode === 'stopwatch' && active.status === 'completed') {
			active.status = 'paused';
		}
		this.persist();
		this.ensureTicker();
	}

	toggleStep(stepId: string, checked: boolean) {
		const active = this.selectedActiveTimer;
		if (active) {
			active.checkedMap = { ...active.checkedMap, [stepId]: checked };
			this.persist();
		} else {
			this.draftCheckedMap = { ...this.draftCheckedMap, [stepId]: checked };
		}
	}

	startSelected() {
		const now = Date.now();
		this.nowMs = now;
		const existing = this.selectedActiveTimer;
		if (existing) {
			if (existing.status === 'running') return;
			if (existing.mode === 'countdown' && existing.status === 'completed') {
				// Restart countdown from 0 if already finished and user clicks Start
				existing.accumulatedSeconds = 0;
			}
			existing.status = 'running';
			existing.segmentStartedAtMs = now;
			this.persist();
			this.ensureTicker();
			return;
		}

		const draft = this.draftRoutine;
		if (!draft) return;

		const timer: ActiveRoutineTimer = {
			routineId: draft.id,
			routineName: draft.name,
			sessionGroup: draft.sessionGroup,
			description: draft.description,
			focusLevel: draft.focusLevel,
			categoryName: draft.categoryName,
			categoryColor: draft.categoryColor,
			estimatedMinutes: draft.estimatedMinutes,
			targetSeconds: Math.max(1, draft.estimatedMinutes) * 60,
			activityId: draft.activityId,
			activityName: draft.activityName,
			checklistItems: draft.checklistItems,
			checkedMap: { ...this.draftCheckedMap },
			mode: this.draftMode,
			status: 'running',
			accumulatedSeconds: 0,
			segmentStartedAtMs: now
		};

		this.activeTimers = [timer, ...this.activeTimers];
		this.selectedRoutineId = timer.routineId;
		this.draftRoutine = null;
		this.persist();
		this.ensureTicker();
		toast.success(`Tracking "${timer.routineName}"`);
	}

	pause(routineId: string) {
		const timer = this.getTimer(routineId);
		if (!timer || timer.status !== 'running') return;
		const now = Date.now();
		this.nowMs = now;
		timer.accumulatedSeconds = this.getElapsedSeconds(timer, now);
		timer.segmentStartedAtMs = null;
		timer.status = 'paused';
		this.persist();
		this.ensureTicker();
	}

	resume(routineId: string) {
		const timer = this.getTimer(routineId);
		if (!timer || timer.status === 'running') return;
		const now = Date.now();
		this.nowMs = now;
		if (timer.mode === 'countdown' && timer.status === 'completed') {
			timer.accumulatedSeconds = 0;
		}
		timer.status = 'running';
		timer.segmentStartedAtMs = now;
		this.persist();
		this.ensureTicker();
	}

	extendCountdown(routineId: string, extraMinutes = 5) {
		const timer = this.getTimer(routineId);
		if (!timer) return;
		const now = Date.now();
		this.nowMs = now;
		timer.mode = 'countdown';
		timer.targetSeconds += extraMinutes * 60;
		if (timer.status === 'completed') {
			timer.status = 'running';
			timer.segmentStartedAtMs = now;
		}
		this.persist();
		this.ensureTicker();
	}

	reset(routineId: string) {
		const timer = this.getTimer(routineId);
		if (!timer) return;
		timer.accumulatedSeconds = 0;
		timer.segmentStartedAtMs = null;
		timer.status = 'paused';
		timer.targetSeconds = Math.max(1, timer.estimatedMinutes) * 60;
		this.persist();
		this.ensureTicker();
	}

	discard(routineId: string) {
		const idx = this.activeTimers.findIndex((t) => t.routineId === routineId);
		if (idx !== -1) {
			this.activeTimers = this.activeTimers.filter((t) => t.routineId !== routineId);
			this.persist();
			this.ensureTicker();
		}
		if (this.selectedRoutineId === routineId) {
			this.open = false;
			this.selectedRoutineId = null;
			this.draftRoutine = null;
		}
	}

	minimize() {
		this.open = false;
	}

	async complete(routineId: string): Promise<boolean> {
		if (this.completingId) return false;
		const active = this.getTimer(routineId);
		const meta = active
			? { name: active.routineName, estimatedMinutes: active.estimatedMinutes }
			: this.draftRoutine?.id === routineId
				? { name: this.draftRoutine.name, estimatedMinutes: this.draftRoutine.estimatedMinutes }
				: null;

		if (!meta) return false;

		const now = Date.now();
		this.nowMs = now;
		const elapsed = active ? this.getElapsedSeconds(active, now) : 0;
		const actualDurationSeconds = elapsed > 0 ? elapsed : Math.max(1, meta.estimatedMinutes) * 60;

		this.completingId = routineId;
		try {
			const res = await fetch(`/api/routines/${routineId}/complete`, {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ actualDurationSeconds })
			});

			if (!res.ok) {
				const err = await res.json().catch(() => ({}));
				toast.error(String(err.error ?? 'Could not complete routine'));
				return false;
			}

			this.discard(routineId);
			const routineName = meta.name;
			toastWithUndo(
				`Completed "${routineName}"`,
				() => postJson(`/api/routines/${routineId}/undo`),
				{ undoSuccessMessage: `Undid "${routineName}"` }
			);
			await invalidateAll();
			return true;
		} finally {
			this.completingId = null;
		}
	}
}

export const routineTimer = new RoutineTimerStore();
