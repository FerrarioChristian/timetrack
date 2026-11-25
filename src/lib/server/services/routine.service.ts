import { and, asc, desc, eq, gte, inArray, isNull } from 'drizzle-orm';
import { db } from '#lib/server/db/index.js';
import {
	activities,
	activitySessions,
	routineChecklistItems,
	routineCompletions,
	routines,
	type RecurrenceType
} from '#lib/server/db/schema.js';
import {
	describeRecurrence,
	evaluateRoutine,
	normalizeTargetWeekdays,
	type RoutineStatus
} from '#lib/server/domain/recurrence.js';
import {
	buildConsistencyHeatmap,
	type HeatmapCompletionInput,
	type HeatmapResult
} from '#lib/server/domain/heatmap.js';
import {
	addDays,
	getMonthYear,
	startOfIsoWeek,
	startOfMonth,
	toLocalDateString
} from '#lib/utils/date.js';

export interface RoutineView {
	id: string;
	name: string;
	description: string | null;
	sessionGroup: string;
	estimatedMinutes: number;
	recurrenceType: RecurrenceType;
	frequencyDays: number | null;
	targetDaysOfWeek: number[] | null;
	recurrenceLabel: string;
	activityId: string | null;
	activityName: string | null;
	lastCompletedAt: string | null;
	lastCompletedDate: string | null;
	checklistItems: Array<{ id: string; label: string; sortOrder: number }>;
	status: RoutineStatus;
	nextDueDate: string;
	daysOverdue: number;
	daysUntilDue: number;
	isDueOrOverdue: boolean;
}

export interface RoutineSessionSummary {
	sessionGroup: string;
	totalTasks: number;
	dueTasks: number;
	totalEstimatedMinutesDue: number;
	dueRoutines: RoutineView[];
}

export interface RoutineStatsView {
	totalRoutines: number;
	dueTodayCount: number;
	overdueCount: number;
	completedTodayCount: number;
	totalEstimatedMinutesDue: number;
	completedThisWeekCount: number;
	completedThisMonthCount: number;
	totalActualSecondsThisWeek: number;
	onTimeRatePercent: number;
	averageDurationMinutes: number | null;
	completionsPerGroupWeek: Array<{ group: string; count: number }>;
}

export interface RoutinesPageData {
	routines: RoutineView[];
	dueRoutines: RoutineView[];
	sessionSummaries: RoutineSessionSummary[];
	existingGroups: string[];
	stats: RoutineStatsView;
	heatmapRawCompletions: HeatmapCompletionInput[];
	initialHeatmap: HeatmapResult;
	todayStr: string;
}

export async function getRoutinesPageData(
	userId: string,
	timeZone: string
): Promise<RoutinesPageData> {
	const now = new Date();
	const todayStr = toLocalDateString(now, timeZone);
	const weekStartStr = startOfIsoWeek(todayStr);
	const { year, month } = getMonthYear(todayStr);
	const monthStartStr = startOfMonth(year, month);
	const heatmapStartStr = addDays(startOfIsoWeek(todayStr), -26 * 7);

	const [routineRows, allCompletions] = await Promise.all([
		db
			.select({
				id: routines.id,
				name: routines.name,
				description: routines.description,
				sessionGroup: routines.sessionGroup,
				estimatedMinutes: routines.estimatedMinutes,
				recurrenceType: routines.recurrenceType,
				frequencyDays: routines.frequencyDays,
				targetDaysOfWeek: routines.targetDaysOfWeek,
				activityId: routines.activityId,
				activityName: activities.name,
				lastCompletedAt: routines.lastCompletedAt,
				lastCompletedDate: routines.lastCompletedDate
			})
			.from(routines)
			.leftJoin(activities, eq(routines.activityId, activities.id))
			.where(and(eq(routines.userId, userId), isNull(routines.archivedAt)))
			.orderBy(asc(routines.sessionGroup), asc(routines.name)),
		db
			.select({
				routineId: routineCompletions.routineId,
				completedDate: routineCompletions.completedDate,
				actualDurationSeconds: routineCompletions.actualDurationSeconds,
				onTime: routineCompletions.onTime
			})
			.from(routineCompletions)
			.where(eq(routineCompletions.userId, userId))
	]);

	const routineIds = routineRows.map((r) => r.id);
	const checklistRows =
		routineIds.length > 0
			? await db
					.select()
					.from(routineChecklistItems)
					.where(inArray(routineChecklistItems.routineId, routineIds))
					.orderBy(asc(routineChecklistItems.sortOrder))
			: [];

	const checklistByRoutine = new Map<
		string,
		Array<{ id: string; label: string; sortOrder: number }>
	>();
	for (const item of checklistRows) {
		const list = checklistByRoutine.get(item.routineId) ?? [];
		list.push({ id: item.id, label: item.label, sortOrder: item.sortOrder });
		checklistByRoutine.set(item.routineId, list);
	}

	const routineGroupById = new Map<string, string>();
	const views: RoutineView[] = routineRows.map((r) => {
		routineGroupById.set(r.id, r.sessionGroup);
		const ev = evaluateRoutine(r, todayStr);
		return {
			id: r.id,
			name: r.name,
			description: r.description,
			sessionGroup: r.sessionGroup,
			estimatedMinutes: r.estimatedMinutes,
			recurrenceType: r.recurrenceType,
			frequencyDays: r.frequencyDays,
			targetDaysOfWeek: r.targetDaysOfWeek,
			recurrenceLabel: describeRecurrence(r),
			activityId: r.activityId,
			activityName: r.activityName,
			lastCompletedAt: r.lastCompletedAt ? r.lastCompletedAt.toISOString() : null,
			lastCompletedDate: r.lastCompletedDate,
			checklistItems: checklistByRoutine.get(r.id) ?? [],
			status: ev.status,
			nextDueDate: ev.nextDueDate,
			daysOverdue: ev.daysOverdue,
			daysUntilDue: ev.daysUntilDue,
			isDueOrOverdue: ev.isDueOrOverdue
		};
	});

	const dueRoutines = views.filter((r) => r.isDueOrOverdue);

	// Session grouping
	const groupMap = new Map<string, RoutineView[]>();
	for (const r of views) {
		const list = groupMap.get(r.sessionGroup) ?? [];
		list.push(r);
		groupMap.set(r.sessionGroup, list);
	}

	const sessionSummaries: RoutineSessionSummary[] = Array.from(groupMap.entries()).map(
		([sessionGroup, list]) => {
			const due = list.filter((r) => r.isDueOrOverdue);
			return {
				sessionGroup,
				totalTasks: list.length,
				dueTasks: due.length,
				totalEstimatedMinutesDue: due.reduce((sum, r) => sum + r.estimatedMinutes, 0),
				dueRoutines: due
			};
		}
	);

	// Stats
	let dueTodayCount = 0;
	let overdueCount = 0;
	let completedTodayCount = 0;
	let totalEstimatedMinutesDue = 0;

	for (const r of views) {
		if (r.status === 'COMPLETED_TODAY') completedTodayCount++;
		if (r.status === 'OVERDUE') overdueCount++;
		if (r.isDueOrOverdue) {
			dueTodayCount++;
			totalEstimatedMinutesDue += r.estimatedMinutes;
		}
	}

	let completedThisWeekCount = 0;
	let completedThisMonthCount = 0;
	let totalActualSecondsThisWeek = 0;
	let onTimeTotal = 0;
	let durationSumSec = 0;
	let durationCount = 0;
	const groupWeekCounts = new Map<string, number>();
	const heatmapRawCompletions: HeatmapCompletionInput[] = [];

	for (const c of allCompletions) {
		if (c.onTime) onTimeTotal++;
		if (c.actualDurationSeconds !== null && c.actualDurationSeconds > 0) {
			durationSumSec += c.actualDurationSeconds;
			durationCount++;
		}
		if (c.completedDate >= weekStartStr && c.completedDate <= todayStr) {
			completedThisWeekCount++;
			if (c.actualDurationSeconds) totalActualSecondsThisWeek += c.actualDurationSeconds;
			const grp = routineGroupById.get(c.routineId) ?? 'Other';
			groupWeekCounts.set(grp, (groupWeekCounts.get(grp) ?? 0) + 1);
		}
		if (c.completedDate >= monthStartStr && c.completedDate <= todayStr) {
			completedThisMonthCount++;
		}
		if (c.completedDate >= heatmapStartStr && c.completedDate <= todayStr) {
			heatmapRawCompletions.push({
				routineId: c.routineId,
				completedDate: c.completedDate
			});
		}
	}

	const onTimeRatePercent =
		allCompletions.length > 0 ? Math.round((onTimeTotal / allCompletions.length) * 1000) / 10 : 100;

	const averageDurationMinutes =
		durationCount > 0 ? Math.round((durationSumSec / durationCount / 60) * 10) / 10 : null;

	const initialHeatmap = buildConsistencyHeatmap({
		completions: heatmapRawCompletions,
		todayStr,
		weeks: 26,
		routineId: null
	});

	return {
		routines: views,
		dueRoutines,
		sessionSummaries,
		existingGroups: Array.from(groupMap.keys()).sort(),
		stats: {
			totalRoutines: views.length,
			dueTodayCount,
			overdueCount,
			completedTodayCount,
			totalEstimatedMinutesDue,
			completedThisWeekCount,
			completedThisMonthCount,
			totalActualSecondsThisWeek,
			onTimeRatePercent,
			averageDurationMinutes,
			completionsPerGroupWeek: Array.from(groupWeekCounts.entries())
				.map(([group, count]) => ({ group, count }))
				.sort((a, b) => b.count - a.count)
		},
		heatmapRawCompletions,
		initialHeatmap,
		todayStr
	};
}

async function verifyOwnedActivityId(
	userId: string,
	activityId: string | null | undefined
): Promise<string | null> {
	if (!activityId) return null;
	const [owned] = await db
		.select({ id: activities.id })
		.from(activities)
		.where(and(eq(activities.id, activityId), eq(activities.userId, userId)))
		.limit(1);
	return owned ? owned.id : null;
}

export async function createRoutine(
	userId: string,
	input: {
		name: string;
		description?: string | null;
		sessionGroup: string;
		estimatedMinutes: number;
		recurrenceType: RecurrenceType;
		frequencyDays?: number | null;
		targetDaysOfWeek?: number[] | null;
		activityId?: string | null;
		checklistItems: string[];
	}
): Promise<{ id: string }> {
	const safeActivityId = await verifyOwnedActivityId(userId, input.activityId);

	return db.transaction(async (tx) => {
		const [created] = await tx
			.insert(routines)
			.values({
				userId,
				activityId: safeActivityId,
				name: input.name.trim(),
				description: input.description?.trim() || null,
				sessionGroup: input.sessionGroup.trim(),
				estimatedMinutes: input.estimatedMinutes,
				recurrenceType: input.recurrenceType,
				frequencyDays: input.recurrenceType === 'DAYS_INTERVAL' ? (input.frequencyDays ?? 7) : null,
				targetDaysOfWeek:
					input.recurrenceType === 'WEEKLY_DAYS'
						? normalizeTargetWeekdays(input.targetDaysOfWeek)
						: null
			})
			.returning({ id: routines.id });

		const cleanItems = input.checklistItems.map((s) => s.trim()).filter(Boolean);
		if (cleanItems.length > 0) {
			await tx.insert(routineChecklistItems).values(
				cleanItems.map((label, idx) => ({
					routineId: created.id,
					label,
					sortOrder: idx
				}))
			);
		}

		return { id: created.id };
	});
}

export async function updateRoutine(
	userId: string,
	routineId: string,
	input: {
		name: string;
		description?: string | null;
		sessionGroup: string;
		estimatedMinutes: number;
		recurrenceType: RecurrenceType;
		frequencyDays?: number | null;
		targetDaysOfWeek?: number[] | null;
		activityId?: string | null;
		checklistItems: string[];
	}
): Promise<{ ok: true } | { ok: false; error: 'NOT_FOUND' }> {
	const safeActivityId = await verifyOwnedActivityId(userId, input.activityId);

	return db.transaction(async (tx) => {
		const updated = await tx
			.update(routines)
			.set({
				activityId: safeActivityId,
				name: input.name.trim(),
				description: input.description?.trim() || null,
				sessionGroup: input.sessionGroup.trim(),
				estimatedMinutes: input.estimatedMinutes,
				recurrenceType: input.recurrenceType,
				frequencyDays: input.recurrenceType === 'DAYS_INTERVAL' ? (input.frequencyDays ?? 7) : null,
				targetDaysOfWeek:
					input.recurrenceType === 'WEEKLY_DAYS'
						? normalizeTargetWeekdays(input.targetDaysOfWeek)
						: null
			})
			.where(and(eq(routines.id, routineId), eq(routines.userId, userId)))
			.returning({ id: routines.id });

		if (updated.length === 0) return { ok: false, error: 'NOT_FOUND' };

		await tx.delete(routineChecklistItems).where(eq(routineChecklistItems.routineId, routineId));

		const cleanItems = input.checklistItems.map((s) => s.trim()).filter(Boolean);
		if (cleanItems.length > 0) {
			await tx.insert(routineChecklistItems).values(
				cleanItems.map((label, idx) => ({
					routineId,
					label,
					sortOrder: idx
				}))
			);
		}

		return { ok: true };
	});
}

export async function updateRoutineEstimate(
	userId: string,
	routineId: string,
	estimatedMinutes: number
): Promise<{ ok: true } | { ok: false; error: 'NOT_FOUND' }> {
	const updated = await db
		.update(routines)
		.set({ estimatedMinutes })
		.where(and(eq(routines.id, routineId), eq(routines.userId, userId)))
		.returning({ id: routines.id });

	if (updated.length === 0) return { ok: false, error: 'NOT_FOUND' };
	return { ok: true };
}

export async function deleteRoutine(
	userId: string,
	routineId: string
): Promise<{ ok: true } | { ok: false; error: 'NOT_FOUND' }> {
	const deleted = await db
		.delete(routines)
		.where(and(eq(routines.id, routineId), eq(routines.userId, userId)))
		.returning({ id: routines.id });

	if (deleted.length === 0) return { ok: false, error: 'NOT_FOUND' };
	return { ok: true };
}

/**
 * Completes a routine, logs a RoutineCompletion, updates lastCompletedAt/Date,
 * and if linked to a TimeTrack activity with positive duration, creates a linked ActivitySession.
 */
export async function completeRoutine(
	userId: string,
	timeZone: string,
	input: {
		routineId: string;
		actualDurationSeconds?: number | null;
		notes?: string | null;
	}
): Promise<{ ok: true; completionId: string } | { ok: false; error: 'NOT_FOUND' }> {
	const now = new Date();
	const todayStr = toLocalDateString(now, timeZone);

	return db.transaction(async (tx) => {
		const [routine] = await tx
			.select()
			.from(routines)
			.where(and(eq(routines.id, input.routineId), eq(routines.userId, userId)))
			.limit(1);

		if (!routine) return { ok: false, error: 'NOT_FOUND' };

		const evaluation = evaluateRoutine(routine, todayStr);
		const onTime = evaluation.onTimeIfCompletedToday;
		const durSec =
			input.actualDurationSeconds && input.actualDurationSeconds > 0
				? Math.round(input.actualDurationSeconds)
				: null;

		let linkedActivitySessionId: string | null = null;
		if (routine.activityId && durSec && durSec > 0) {
			const startAt = new Date(now.getTime() - durSec * 1000);
			const [sess] = await tx
				.insert(activitySessions)
				.values({
					userId,
					activityId: routine.activityId,
					startAt,
					endAt: now,
					notes: `Routine: ${routine.name}`
				})
				.returning({ id: activitySessions.id });
			linkedActivitySessionId = sess.id;
		}

		await tx
			.update(routines)
			.set({
				lastCompletedAt: now,
				lastCompletedDate: todayStr
			})
			.where(and(eq(routines.id, routine.id), eq(routines.userId, userId)));

		const [completion] = await tx
			.insert(routineCompletions)
			.values({
				userId,
				routineId: routine.id,
				completedAt: now,
				completedDate: todayStr,
				actualDurationSeconds: durSec,
				onTime,
				notes: input.notes?.trim() || null,
				linkedActivitySessionId
			})
			.returning({ id: routineCompletions.id });

		return { ok: true, completionId: completion.id };
	});
}

/**
 * Atomically undoes the latest completion of a routine, removes any auto-logged ActivitySession,
 * and restores `lastCompletedAt` / `lastCompletedDate` to the previous completion.
 */
export async function undoLastRoutineCompletion(
	userId: string,
	routineId: string
): Promise<{ ok: true } | { ok: false; error: 'NOT_FOUND' | 'NO_COMPLETIONS' }> {
	return db.transaction(async (tx) => {
		const [routine] = await tx
			.select({ id: routines.id })
			.from(routines)
			.where(and(eq(routines.id, routineId), eq(routines.userId, userId)))
			.limit(1);

		if (!routine) return { ok: false, error: 'NOT_FOUND' };

		const recent = await tx
			.select()
			.from(routineCompletions)
			.where(
				and(eq(routineCompletions.routineId, routineId), eq(routineCompletions.userId, userId))
			)
			.orderBy(desc(routineCompletions.completedAt))
			.limit(2);

		const latest = recent[0];
		if (!latest) return { ok: false, error: 'NO_COMPLETIONS' };

		await tx
			.delete(routineCompletions)
			.where(and(eq(routineCompletions.id, latest.id), eq(routineCompletions.userId, userId)));

		if (latest.linkedActivitySessionId) {
			await tx
				.delete(activitySessions)
				.where(
					and(
						eq(activitySessions.id, latest.linkedActivitySessionId),
						eq(activitySessions.userId, userId)
					)
				);
		}

		const previous = recent[1] ?? null;
		await tx
			.update(routines)
			.set({
				lastCompletedAt: previous ? previous.completedAt : null,
				lastCompletedDate: previous ? previous.completedDate : null
			})
			.where(and(eq(routines.id, routineId), eq(routines.userId, userId)));

		return { ok: true };
	});
}

export async function completeBatchRoutineSession(
	userId: string,
	timeZone: string,
	items: Array<{ routineId: string; actualDurationSeconds: number; notes?: string | null }>
): Promise<{ completedCount: number }> {
	let completedCount = 0;
	for (const item of items) {
		const res = await completeRoutine(userId, timeZone, {
			routineId: item.routineId,
			actualDurationSeconds: item.actualDurationSeconds,
			notes: item.notes ?? 'Completed via Session Runner'
		});
		if (res.ok) completedCount++;
	}
	return { completedCount };
}

export async function getRoutinesAndCompletionsForCalendar(
	userId: string,
	rangeStart: string,
	rangeEnd: string
) {
	const [userRoutines, completions] = await Promise.all([
		db
			.select({
				id: routines.id,
				name: routines.name,
				sessionGroup: routines.sessionGroup,
				estimatedMinutes: routines.estimatedMinutes,
				recurrenceType: routines.recurrenceType,
				frequencyDays: routines.frequencyDays,
				targetDaysOfWeek: routines.targetDaysOfWeek,
				lastCompletedDate: routines.lastCompletedDate
			})
			.from(routines)
			.where(and(eq(routines.userId, userId), isNull(routines.archivedAt)))
			.orderBy(asc(routines.sessionGroup), asc(routines.name)),
		db
			.select({
				routineId: routineCompletions.routineId,
				completedDate: routineCompletions.completedDate,
				actualDurationSeconds: routineCompletions.actualDurationSeconds,
				onTime: routineCompletions.onTime
			})
			.from(routineCompletions)
			.where(
				and(
					eq(routineCompletions.userId, userId),
					gte(routineCompletions.completedDate, rangeStart)
				)
			)
	]);

	return {
		routines: userRoutines,
		completions: completions.filter((c) => c.completedDate <= rangeEnd)
	};
}
