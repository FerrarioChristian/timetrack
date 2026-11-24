import { addDays, getIsoWeekday } from '#lib/utils/date.js';
import {
	evaluateRoutine,
	normalizeTargetWeekdays,
	type RoutineRecurrenceType
} from './recurrence.js';

export type CalendarRoutineEventStatus =
	| 'COMPLETED'
	| 'DUE_TODAY'
	| 'OVERDUE'
	| 'PROJECTED_FUTURE';

export interface ProjectableRoutine {
	id: string;
	name: string;
	sessionGroup: string;
	estimatedMinutes: number;
	recurrenceType: RoutineRecurrenceType;
	frequencyDays: number | null;
	targetDaysOfWeek: number[] | null;
	lastCompletedDate: string | null;
}

export interface RoutineCompletionRecord {
	routineId: string;
	completedDate: string;
	actualDurationSeconds: number | null;
	onTime: boolean;
}

export interface ProjectedRoutineEvent {
	routineId: string;
	name: string;
	sessionGroup: string;
	estimatedMinutes: number;
	status: CalendarRoutineEventStatus;
	actualDurationSeconds: number | null;
	onTime: boolean;
}

/**
 * Projects routine events (past/present completions, today's pending/overdue, and future occurrences)
 * over any inclusive date range `[rangeStart, rangeEnd]`.
 */
export function projectRoutinesForRange(params: {
	routines: ProjectableRoutine[];
	completions: RoutineCompletionRecord[];
	rangeStart: string;
	rangeEnd: string;
	todayStr: string;
}): Record<string, ProjectedRoutineEvent[]> {
	const { routines, completions, rangeStart, rangeEnd, todayStr } = params;
	const routineById = new Map(routines.map((r) => [r.id, r]));
	const eventsByDate: Record<string, ProjectedRoutineEvent[]> = {};

	const pushEvent = (dateStr: string, ev: ProjectedRoutineEvent) => {
		if (dateStr < rangeStart || dateStr > rangeEnd) return;
		if (!eventsByDate[dateStr]) eventsByDate[dateStr] = [];
		eventsByDate[dateStr].push(ev);
	};

	const completedTodayIds = new Set<string>();

	// 1. Actual completions inside range
	for (const comp of completions) {
		if (comp.completedDate < rangeStart || comp.completedDate > rangeEnd) continue;
		const routine = routineById.get(comp.routineId);
		if (!routine) continue;

		if (comp.completedDate === todayStr) {
			completedTodayIds.add(routine.id);
		}

		pushEvent(comp.completedDate, {
			routineId: routine.id,
			name: routine.name,
			sessionGroup: routine.sessionGroup,
			estimatedMinutes: routine.estimatedMinutes,
			status: 'COMPLETED',
			actualDurationSeconds: comp.actualDurationSeconds,
			onTime: comp.onTime
		});
	}

	// 2. Today's due / overdue routines (not already completed today)
	if (todayStr >= rangeStart && todayStr <= rangeEnd) {
		for (const routine of routines) {
			if (completedTodayIds.has(routine.id)) continue;
			const evaluation = evaluateRoutine(routine, todayStr);
			if (evaluation.status === 'DUE_TODAY' || evaluation.status === 'OVERDUE') {
				pushEvent(todayStr, {
					routineId: routine.id,
					name: routine.name,
					sessionGroup: routine.sessionGroup,
					estimatedMinutes: routine.estimatedMinutes,
					status: evaluation.status,
					actualDurationSeconds: null,
					onTime: evaluation.status === 'DUE_TODAY'
				});
			}
		}
	}

	// 3. Future projections on [max(today + 1, rangeStart), rangeEnd]
	const tomorrowStr = addDays(todayStr, 1);
	const projectionStart = tomorrowStr > rangeStart ? tomorrowStr : rangeStart;

	if (projectionStart <= rangeEnd) {
		for (const routine of routines) {
			if (routine.recurrenceType === 'DAYS_INTERVAL') {
				const interval =
					routine.frequencyDays !== null && routine.frequencyDays > 0 ? routine.frequencyDays : 7;
				const evaluation = evaluateRoutine(routine, todayStr);
				let cursor = evaluation.nextDueDate;

				// If due today or overdue, assume completed today so next projection is today + interval
				if (cursor <= todayStr) {
					cursor = addDays(todayStr, interval);
				}

				while (cursor <= rangeEnd) {
					if (cursor >= projectionStart) {
						pushEvent(cursor, {
							routineId: routine.id,
							name: routine.name,
							sessionGroup: routine.sessionGroup,
							estimatedMinutes: routine.estimatedMinutes,
							status: 'PROJECTED_FUTURE',
							actualDurationSeconds: null,
							onTime: true
						});
					}
					cursor = addDays(cursor, interval);
				}
			} else {
				const weekdaySet = new Set(normalizeTargetWeekdays(routine.targetDaysOfWeek));
				let cursor = projectionStart;
				while (cursor <= rangeEnd) {
					if (weekdaySet.has(getIsoWeekday(cursor))) {
						pushEvent(cursor, {
							routineId: routine.id,
							name: routine.name,
							sessionGroup: routine.sessionGroup,
							estimatedMinutes: routine.estimatedMinutes,
							status: 'PROJECTED_FUTURE',
							actualDurationSeconds: null,
							onTime: true
						});
					}
					cursor = addDays(cursor, 1);
				}
			}
		}
	}

	return eventsByDate;
}
