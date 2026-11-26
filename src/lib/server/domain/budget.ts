import type { FocusLevel } from '#lib/utils/focus.js';

export interface CommittedBudgetItem {
	minutes: number;
	focusLevel: FocusLevel;
	completed?: boolean;
}

export interface DailyBudgetInput {
	wakeTime: string; // 'HH:MM'
	bedTime: string; // 'HH:MM'
	sleepTargetMinutes: number;
	loggedSleepMinutes: number | null;
	trackedWallClockSeconds: number;
	trackedRawSeconds: number;
	committedItems: CommittedBudgetItem[];
}

export interface DailyBudgetResult {
	sleepMinutes: number;
	sleepTargetMinutes: number;
	isSleepLogged: boolean;
	wakingBudgetMinutes: number;
	plannedTotalMinutes: number;
	plannedRemainingMinutes: number;
	plannedByFocus: Record<FocusLevel, number>;
	trackedWallClockMinutes: number;
	trackedRawMinutes: number;
	multitaskedBonusMinutes: number;
	remainingFreeMinutes: number;
	overbookedMinutes: number;
	utilizationPercent: number;
}

/**
 * Parses an `'HH:MM'` string into minutes since midnight (`0..1439`).
 * Returns `fallback` when malformed.
 */
export function parseTimeToMinutes(hhmm: string, fallback: number): number {
	const match = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
	if (!match) return fallback;
	const h = Number(match[1]);
	const m = Number(match[2]);
	if (h < 0 || h > 23 || m < 0 || m > 59) return fallback;
	return h * 60 + m;
}

/**
 * Computes overnight or same-day duration in minutes between two `'HH:MM'` times.
 * Example: `23:30` -> `07:30` returns `480` (8h). `08:00` -> `23:30` returns `930` (15h 30m).
 */
export function computeClockSpanMinutes(startHHMM: string, endHHMM: string): number {
	const start = parseTimeToMinutes(startHHMM, 0);
	const end = parseTimeToMinutes(endHHMM, 0);
	const diff = (end - start + 1440) % 1440;
	return diff === 0 ? 1440 : diff;
}

/**
 * Computes daily waking capacity, sleep allowance, committed workload by focus level,
 * wall-clock tracked time, and remaining free space for Today Command Center.
 */
export function computeDailyBudget(input: DailyBudgetInput): DailyBudgetResult {
	const isSleepLogged = input.loggedSleepMinutes !== null && input.loggedSleepMinutes > 0;
	const sleepMinutes = isSleepLogged
		? Math.min(1440, Math.max(0, Math.round(input.loggedSleepMinutes!)))
		: Math.min(1440, Math.max(0, Math.round(input.sleepTargetMinutes)));

	// If sleep was explicitly logged, waking capacity is 24h - loggedSleep.
	// Otherwise derive waking window from wakeTime -> bedTime (clamped sensibly).
	const scheduledWaking = computeClockSpanMinutes(input.wakeTime, input.bedTime);
	const wakingBudgetMinutes = isSleepLogged
		? Math.max(60, 1440 - sleepMinutes)
		: Math.max(60, scheduledWaking);

	const plannedByFocus: Record<FocusLevel, number> = {
		HIGH: 0,
		MEDIUM: 0,
		LOW: 0
	};

	let plannedTotalMinutes = 0;
	let plannedRemainingMinutes = 0;

	for (const item of input.committedItems) {
		const mins = Math.max(0, Math.round(item.minutes));
		plannedTotalMinutes += mins;
		plannedByFocus[item.focusLevel] += mins;
		if (!item.completed) {
			plannedRemainingMinutes += mins;
		}
	}

	const trackedWallClockMinutes = Math.round(input.trackedWallClockSeconds / 60);
	const trackedRawMinutes = Math.round(input.trackedRawSeconds / 60);
	const multitaskedBonusMinutes = Math.max(0, trackedRawMinutes - trackedWallClockMinutes);

	// Effective occupied day load = max(tracked, planned) or tracked + remaining planned
	const occupiedMinutes = trackedWallClockMinutes + plannedRemainingMinutes;
	const effectiveLoad = Math.max(plannedTotalMinutes, occupiedMinutes);
	const remainingFreeMinutes = Math.max(0, wakingBudgetMinutes - effectiveLoad);
	const overbookedMinutes = Math.max(0, effectiveLoad - wakingBudgetMinutes);
	const utilizationPercent = Math.min(
		100,
		Math.round((effectiveLoad / Math.max(1, wakingBudgetMinutes)) * 100)
	);

	return {
		sleepMinutes,
		sleepTargetMinutes: input.sleepTargetMinutes,
		isSleepLogged,
		wakingBudgetMinutes,
		plannedTotalMinutes,
		plannedRemainingMinutes,
		plannedByFocus,
		trackedWallClockMinutes,
		trackedRawMinutes,
		multitaskedBonusMinutes,
		remainingFreeMinutes,
		overbookedMinutes,
		utilizationPercent
	};
}
