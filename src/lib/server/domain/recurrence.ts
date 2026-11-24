import { addDays, diffDays, getIsoWeekday } from '#lib/utils/date.js';

export type RoutineRecurrenceType = 'DAYS_INTERVAL' | 'WEEKLY_DAYS';
export type RoutineStatus = 'OVERDUE' | 'DUE_TODAY' | 'COMPLETED_TODAY' | 'UPCOMING';

export interface RecurrenceInput {
	recurrenceType: RoutineRecurrenceType;
	frequencyDays: number | null;
	targetDaysOfWeek: number[] | null;
	lastCompletedDate: string | null;
}

export interface RoutineEvaluation {
	status: RoutineStatus;
	nextDueDate: string;
	daysOverdue: number;
	daysUntilDue: number;
	isDueOrOverdue: boolean;
	onTimeIfCompletedToday: boolean;
}

const WEEKDAY_SHORT: Record<number, string> = {
	1: 'Mon',
	2: 'Tue',
	3: 'Wed',
	4: 'Thu',
	5: 'Fri',
	6: 'Sat',
	7: 'Sun'
};

export function normalizeTargetWeekdays(days: number[] | null | undefined): number[] {
	if (!days || days.length === 0) return [1];
	const valid = Array.from(new Set(days.filter((d) => Number.isInteger(d) && d >= 1 && d <= 7)));
	valid.sort((a, b) => a - b);
	return valid.length > 0 ? valid : [1];
}

function findNextMatchingWeekday(fromDateStr: string, weekdays: Set<number>): string {
	for (let i = 0; i < 7; i++) {
		const candidate = addDays(fromDateStr, i);
		if (weekdays.has(getIsoWeekday(candidate))) {
			return candidate;
		}
	}
	return fromDateStr;
}

/**
 * Computes the next due date ('YYYY-MM-DD') for a routine relative to `todayStr`.
 *
 * Semantics:
 * - DAYS_INTERVAL: floating interval relative to `lastCompletedDate` (`lastCompletedDate + interval`).
 *   If never completed, due `todayStr`.
 * - WEEKLY_DAYS: anchored to specific ISO weekdays (`1=Mon .. 7=Sun`).
 *   If completed today, returns next matching weekday from tomorrow.
 *   If not completed today and today is a target weekday, returns `todayStr` (DUE_TODAY).
 *   Otherwise scans `lastCompletedDate + 1 .. yesterday` for the earliest missed target day (OVERDUE),
 *   or returns the next upcoming matching weekday.
 */
export function computeNextDueDate(input: RecurrenceInput, todayStr: string): string {
	if (input.recurrenceType === 'WEEKLY_DAYS') {
		const weekdaySet = new Set(normalizeTargetWeekdays(input.targetDaysOfWeek));

		if (!input.lastCompletedDate) {
			return findNextMatchingWeekday(todayStr, weekdaySet);
		}

		if (input.lastCompletedDate >= todayStr) {
			return findNextMatchingWeekday(addDays(todayStr, 1), weekdaySet);
		}

		if (weekdaySet.has(getIsoWeekday(todayStr))) {
			return todayStr;
		}

		let cursor = addDays(input.lastCompletedDate, 1);
		while (cursor < todayStr) {
			if (weekdaySet.has(getIsoWeekday(cursor))) {
				return cursor;
			}
			cursor = addDays(cursor, 1);
		}

		return findNextMatchingWeekday(addDays(todayStr, 1), weekdaySet);
	}

	// DAYS_INTERVAL
	const interval =
		input.frequencyDays !== null && input.frequencyDays > 0 ? input.frequencyDays : 7;

	if (!input.lastCompletedDate) {
		return todayStr;
	}

	return addDays(input.lastCompletedDate, interval);
}

export function evaluateRoutine(input: RecurrenceInput, todayStr: string): RoutineEvaluation {
	const nextDueDate = computeNextDueDate(input, todayStr);

	if (input.lastCompletedDate === todayStr) {
		const daysUntilDue = Math.max(0, diffDays(todayStr, nextDueDate));
		return {
			status: 'COMPLETED_TODAY',
			nextDueDate,
			daysOverdue: 0,
			daysUntilDue,
			isDueOrOverdue: false,
			onTimeIfCompletedToday: true
		};
	}

	if (nextDueDate < todayStr) {
		const daysOverdue = diffDays(nextDueDate, todayStr);
		return {
			status: 'OVERDUE',
			nextDueDate,
			daysOverdue,
			daysUntilDue: 0,
			isDueOrOverdue: true,
			onTimeIfCompletedToday: false
		};
	}

	if (nextDueDate === todayStr) {
		return {
			status: 'DUE_TODAY',
			nextDueDate,
			daysOverdue: 0,
			daysUntilDue: 0,
			isDueOrOverdue: true,
			onTimeIfCompletedToday: true
		};
	}

	return {
		status: 'UPCOMING',
		nextDueDate,
		daysOverdue: 0,
		daysUntilDue: diffDays(todayStr, nextDueDate),
		isDueOrOverdue: false,
		onTimeIfCompletedToday: true
	};
}

export function describeRecurrence(
	input: Pick<RecurrenceInput, 'recurrenceType' | 'frequencyDays' | 'targetDaysOfWeek'>
): string {
	if (input.recurrenceType === 'WEEKLY_DAYS') {
		const days = normalizeTargetWeekdays(input.targetDaysOfWeek);
		if (days.length === 7) return 'Every day';
		return `Every ${days.map((d) => WEEKDAY_SHORT[d]).join(', ')}`;
	}

	const n = input.frequencyDays !== null && input.frequencyDays > 0 ? input.frequencyDays : 7;
	if (n === 1) return 'Every day';
	if (n === 7) return 'Every week';
	if (n % 7 === 0) return `Every ${n / 7} weeks`;
	return `Every ${n} days`;
}
