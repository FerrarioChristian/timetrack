import { and, asc, desc, eq, gte, inArray, isNull } from 'drizzle-orm';
import { db } from '#lib/server/db/index.js';
import {
	activities,
	activitySessions,
	categories,
	routineChecklistItems,
	routineCompletions,
	routineGroups,
	routines,
	type FocusLevel,
	type RecurrenceType,
	type TimeSlot
} from '#lib/server/db/schema.js';
import {
	computeSkipUntilDate,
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
	diffDays,
	getMonthYear,
	startOfIsoWeek,
	startOfMonth,
	toLocalDateString
} from '#lib/utils/date.js';
import {
	getOrCreateRoutineGroup,
	listRoutineGroups,
	type RoutineGroupView
} from './routine-group.service.js';

export interface RoutineView {
	id: string;
	name: string;
	description: string | null;
	groupId: string;
	sessionGroup: string;
	categoryId: string | null;
	categoryName: string | null;
	categoryColor: string;
	focusLevel: FocusLevel;
	timeSlot: TimeSlot;
	preferredTime: string | null;
	estimatedMinutes: number;
	recurrenceType: RecurrenceType;
	frequencyDays: number | null;
	targetDaysOfWeek: number[] | null;
	recurrenceLabel: string;
	activityId: string | null;
	activityName: string | null;
	lastCompletedAt: string | null;
	lastCompletedDate: string | null;
	postponedUntil: string | null;
	skippedUntil: string | null;
	pulledToDate: string | null;
	checklistItems: Array<{ id: string; label: string; sortOrder: number }>;
	status: RoutineStatus;
	nextDueDate: string;
	daysOverdue: number;
	daysUntilDue: number;
	isDueOrOverdue: boolean;
	isPulledEarly: boolean;
}

export interface RoutineSessionSummary {
	groupId: string;
	sessionGroup: string;
	categoryId: string | null;
	categoryName: string | null;
	categoryColor: string;
	defaultTimeSlot: TimeSlot;
	totalTasks: number;
	dueTasks: number;
	totalEstimatedMinutesDue: number;
	dueRoutines: RoutineView[];
	upcomingSoonRoutines: RoutineView[];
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
	postponedRoutines: RoutineView[];
	groups: RoutineGroupView[];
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

	const [groups, routineRows, allCompletions, categoryRows] = await Promise.all([
		listRoutineGroups(userId),
		db
			.select({
				id: routines.id,
				name: routines.name,
				description: routines.description,
				groupId: routines.groupId,
				groupName: routineGroups.name,
				groupCategoryId: routineGroups.categoryId,
				groupDefaultTimeSlot: routineGroups.defaultTimeSlot,
				routineCategoryId: routines.categoryId,
				focusLevel: routines.focusLevel,
				timeSlot: routines.timeSlot,
				preferredTime: routines.preferredTime,
				estimatedMinutes: routines.estimatedMinutes,
				recurrenceType: routines.recurrenceType,
				frequencyDays: routines.frequencyDays,
				targetDaysOfWeek: routines.targetDaysOfWeek,
				activityId: routines.activityId,
				activityName: activities.name,
				lastCompletedAt: routines.lastCompletedAt,
				lastCompletedDate: routines.lastCompletedDate,
				postponedUntil: routines.postponedUntil,
				skippedUntil: routines.skippedUntil,
				pulledToDate: routines.pulledToDate
			})
			.from(routines)
			.innerJoin(routineGroups, eq(routines.groupId, routineGroups.id))
			.leftJoin(activities, eq(routines.activityId, activities.id))
			.where(and(eq(routines.userId, userId), isNull(routines.archivedAt)))
			.orderBy(asc(routineGroups.sortOrder), asc(routineGroups.name), asc(routines.name)),
		db
			.select({
				routineId: routineCompletions.routineId,
				completedDate: routineCompletions.completedDate,
				actualDurationSeconds: routineCompletions.actualDurationSeconds,
				onTime: routineCompletions.onTime
			})
			.from(routineCompletions)
			.where(eq(routineCompletions.userId, userId)),
		db
			.select({ id: categories.id, name: categories.name, color: categories.color })
			.from(categories)
			.where(eq(categories.userId, userId))
	]);

	const categoryMap = new Map(categoryRows.map((c) => [c.id, c]));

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

	const routineGroupNameById = new Map<string, string>();
	const views: RoutineView[] = routineRows.map((r) => {
		routineGroupNameById.set(r.id, r.groupName);
		const ev = evaluateRoutine(r, todayStr);
		const resolvedCategoryId = r.routineCategoryId ?? r.groupCategoryId ?? null;
		const cat = resolvedCategoryId ? categoryMap.get(resolvedCategoryId) : null;
		const effectiveTimeSlot = r.timeSlot !== 'FLEXIBLE' ? r.timeSlot : r.groupDefaultTimeSlot;

		return {
			id: r.id,
			name: r.name,
			description: r.description,
			groupId: r.groupId,
			sessionGroup: r.groupName,
			categoryId: resolvedCategoryId,
			categoryName: cat?.name ?? null,
			categoryColor: cat?.color ?? 'slate',
			focusLevel: r.focusLevel,
			timeSlot: effectiveTimeSlot,
			preferredTime: r.preferredTime,
			estimatedMinutes: r.estimatedMinutes,
			recurrenceType: r.recurrenceType,
			frequencyDays: r.frequencyDays,
			targetDaysOfWeek: r.targetDaysOfWeek,
			recurrenceLabel: describeRecurrence(r),
			activityId: r.activityId,
			activityName: r.activityName,
			lastCompletedAt: r.lastCompletedAt ? r.lastCompletedAt.toISOString() : null,
			lastCompletedDate: r.lastCompletedDate,
			postponedUntil: r.postponedUntil,
			skippedUntil: r.skippedUntil,
			pulledToDate: r.pulledToDate,
			checklistItems: checklistByRoutine.get(r.id) ?? [],
			status: ev.status,
			nextDueDate: ev.nextDueDate,
			daysOverdue: ev.daysOverdue,
			daysUntilDue: ev.daysUntilDue,
			isDueOrOverdue: ev.isDueOrOverdue,
			isPulledEarly: ev.isPulledEarly
		};
	});

	const dueRoutines = views.filter((r) => r.isDueOrOverdue);
	const postponedRoutines = views.filter((r) => r.status === 'POSTPONED');

	// Group views by real groupId preserving group sortOrder
	const routinesByGroupId = new Map<string, RoutineView[]>();
	for (const r of views) {
		const list = routinesByGroupId.get(r.groupId) ?? [];
		list.push(r);
		routinesByGroupId.set(r.groupId, list);
	}

	const sessionSummaries: RoutineSessionSummary[] = groups.map((g) => {
		const list = routinesByGroupId.get(g.id) ?? [];
		const due = list.filter((r) => r.isDueOrOverdue);
		const upcomingSoon = list
			.filter(
				(r) =>
					!r.isDueOrOverdue &&
					r.status !== 'COMPLETED_TODAY' &&
					r.daysUntilDue >= 1 &&
					r.daysUntilDue <= 3
			)
			.sort((a, b) => a.daysUntilDue - b.daysUntilDue || a.name.localeCompare(b.name));

		return {
			groupId: g.id,
			sessionGroup: g.name,
			categoryId: g.categoryId,
			categoryName: g.categoryName,
			categoryColor: g.categoryColor,
			defaultTimeSlot: g.defaultTimeSlot,
			totalTasks: list.length,
			dueTasks: due.length,
			totalEstimatedMinutesDue: due.reduce((sum, r) => sum + r.estimatedMinutes, 0),
			dueRoutines: due,
			upcomingSoonRoutines: upcomingSoon
		};
	});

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
			const grp = routineGroupNameById.get(c.routineId) ?? 'Other';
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
		postponedRoutines,
		groups,
		sessionSummaries,
		existingGroups: groups.map((g) => g.name),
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

async function verifyOwnedCategoryId(
	userId: string,
	categoryId: string | null | undefined
): Promise<string | null> {
	if (!categoryId) return null;
	const [owned] = await db
		.select({ id: categories.id })
		.from(categories)
		.where(and(eq(categories.id, categoryId), eq(categories.userId, userId)))
		.limit(1);
	return owned ? owned.id : null;
}

async function resolveGroupIdForUser(
	userId: string,
	input: { groupId?: string | null; sessionGroup?: string | null; newGroupName?: string | null }
): Promise<string> {
	if (input.newGroupName && input.newGroupName.trim().length > 0) {
		return getOrCreateRoutineGroup(userId, input.newGroupName);
	}
	if (input.groupId) {
		const [owned] = await db
			.select({ id: routineGroups.id })
			.from(routineGroups)
			.where(and(eq(routineGroups.id, input.groupId), eq(routineGroups.userId, userId)))
			.limit(1);
		if (owned) return owned.id;
	}
	return getOrCreateRoutineGroup(userId, input.sessionGroup?.trim() || 'General');
}

export interface RoutineUpsertInput {
	name: string;
	description?: string | null;
	groupId?: string | null;
	sessionGroup?: string | null;
	newGroupName?: string | null;
	categoryId?: string | null;
	focusLevel?: FocusLevel;
	timeSlot?: TimeSlot;
	preferredTime?: string | null;
	estimatedMinutes: number;
	recurrenceType: RecurrenceType;
	frequencyDays?: number | null;
	targetDaysOfWeek?: number[] | null;
	activityId?: string | null;
	checklistItems: string[];
}

export async function createRoutine(
	userId: string,
	input: RoutineUpsertInput
): Promise<{ id: string }> {
	const [resolvedGroupId, safeActivityId, safeCategoryId] = await Promise.all([
		resolveGroupIdForUser(userId, input),
		verifyOwnedActivityId(userId, input.activityId),
		verifyOwnedCategoryId(userId, input.categoryId)
	]);

	return db.transaction(async (tx) => {
		const [created] = await tx
			.insert(routines)
			.values({
				userId,
				groupId: resolvedGroupId,
				categoryId: safeCategoryId,
				activityId: safeActivityId,
				name: input.name.trim(),
				description: input.description?.trim() || null,
				focusLevel: input.focusLevel ?? 'LOW',
				timeSlot: input.timeSlot ?? 'FLEXIBLE',
				preferredTime: input.preferredTime?.trim() || null,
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
	input: RoutineUpsertInput
): Promise<{ ok: true } | { ok: false; error: 'NOT_FOUND' }> {
	const [resolvedGroupId, safeActivityId, safeCategoryId] = await Promise.all([
		resolveGroupIdForUser(userId, input),
		verifyOwnedActivityId(userId, input.activityId),
		verifyOwnedCategoryId(userId, input.categoryId)
	]);

	return db.transaction(async (tx) => {
		const updated = await tx
			.update(routines)
			.set({
				groupId: resolvedGroupId,
				categoryId: safeCategoryId,
				activityId: safeActivityId,
				name: input.name.trim(),
				description: input.description?.trim() || null,
				focusLevel: input.focusLevel ?? 'LOW',
				timeSlot: input.timeSlot ?? 'FLEXIBLE',
				preferredTime: input.preferredTime?.trim() || null,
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

export async function postponeRoutine(
	userId: string,
	routineId: string,
	untilDate: string
): Promise<{ ok: true } | { ok: false; error: 'NOT_FOUND' }> {
	const updated = await db
		.update(routines)
		.set({
			postponedUntil: untilDate,
			pulledToDate: null
		})
		.where(and(eq(routines.id, routineId), eq(routines.userId, userId)))
		.returning({ id: routines.id });

	if (updated.length === 0) return { ok: false, error: 'NOT_FOUND' };
	return { ok: true };
}

export async function skipRoutineOccurrence(
	userId: string,
	routineId: string,
	timeZone: string
): Promise<{ ok: true; skippedUntil: string } | { ok: false; error: 'NOT_FOUND' }> {
	const [routine] = await db
		.select({
			id: routines.id,
			recurrenceType: routines.recurrenceType,
			frequencyDays: routines.frequencyDays,
			targetDaysOfWeek: routines.targetDaysOfWeek
		})
		.from(routines)
		.where(and(eq(routines.id, routineId), eq(routines.userId, userId)))
		.limit(1);

	if (!routine) return { ok: false, error: 'NOT_FOUND' };

	const todayStr = toLocalDateString(new Date(), timeZone);
	const skippedUntil = computeSkipUntilDate(routine, todayStr);

	await db
		.update(routines)
		.set({
			skippedUntil,
			postponedUntil: null,
			pulledToDate: null
		})
		.where(and(eq(routines.id, routineId), eq(routines.userId, userId)));

	return { ok: true, skippedUntil };
}

export async function pullRoutineToToday(
	userId: string,
	routineId: string,
	timeZone: string
): Promise<{ ok: true } | { ok: false; error: 'NOT_FOUND' }> {
	const todayStr = toLocalDateString(new Date(), timeZone);
	const updated = await db
		.update(routines)
		.set({
			pulledToDate: todayStr,
			postponedUntil: null,
			skippedUntil: null
		})
		.where(and(eq(routines.id, routineId), eq(routines.userId, userId)))
		.returning({ id: routines.id });

	if (updated.length === 0) return { ok: false, error: 'NOT_FOUND' };
	return { ok: true };
}

export async function clearRoutineScheduleOverride(
	userId: string,
	routineId: string
): Promise<{ ok: true } | { ok: false; error: 'NOT_FOUND' }> {
	const updated = await db
		.update(routines)
		.set({
			postponedUntil: null,
			skippedUntil: null,
			pulledToDate: null
		})
		.where(and(eq(routines.id, routineId), eq(routines.userId, userId)))
		.returning({ id: routines.id });

	if (updated.length === 0) return { ok: false, error: 'NOT_FOUND' };
	return { ok: true };
}

export interface RoutineCompletionDetailRow {
	id: string;
	completedAt: string;
	completedDate: string;
	actualDurationSeconds: number | null;
	onTime: boolean;
	notes: string | null;
	linkedActivitySessionId: string | null;
}

export interface RoutineDetailView {
	routine: RoutineView;
	completions: RoutineCompletionDetailRow[];
	stats: {
		totalCompletions: number;
		onTimeRatePercent: number;
		averageDurationMinutes: number | null;
		currentStreak: number;
		longestStreak: number;
		lastCompletedDaysAgo: number | null;
	};
	todayStr: string;
}

export async function getRoutineDetails(
	userId: string,
	routineId: string,
	timeZone: string
): Promise<RoutineDetailView | null> {
	const todayStr = toLocalDateString(new Date(), timeZone);

	const [row] = await db
		.select({
			id: routines.id,
			name: routines.name,
			description: routines.description,
			groupId: routines.groupId,
			groupName: routineGroups.name,
			groupCategoryId: routineGroups.categoryId,
			groupDefaultTimeSlot: routineGroups.defaultTimeSlot,
			routineCategoryId: routines.categoryId,
			focusLevel: routines.focusLevel,
			timeSlot: routines.timeSlot,
			preferredTime: routines.preferredTime,
			estimatedMinutes: routines.estimatedMinutes,
			recurrenceType: routines.recurrenceType,
			frequencyDays: routines.frequencyDays,
			targetDaysOfWeek: routines.targetDaysOfWeek,
			activityId: routines.activityId,
			activityName: activities.name,
			lastCompletedAt: routines.lastCompletedAt,
			lastCompletedDate: routines.lastCompletedDate,
			postponedUntil: routines.postponedUntil,
			skippedUntil: routines.skippedUntil,
			pulledToDate: routines.pulledToDate
		})
		.from(routines)
		.innerJoin(routineGroups, eq(routines.groupId, routineGroups.id))
		.leftJoin(activities, eq(routines.activityId, activities.id))
		.where(and(eq(routines.id, routineId), eq(routines.userId, userId)))
		.limit(1);

	if (!row) return null;

	const resolvedCategoryId = row.routineCategoryId ?? row.groupCategoryId ?? null;

	const [catRow, checklistRows, completionRows] = await Promise.all([
		resolvedCategoryId
			? db
					.select({ id: categories.id, name: categories.name, color: categories.color })
					.from(categories)
					.where(and(eq(categories.id, resolvedCategoryId), eq(categories.userId, userId)))
					.limit(1)
					.then((r) => r[0] ?? null)
			: Promise.resolve(null),
		db
			.select()
			.from(routineChecklistItems)
			.where(eq(routineChecklistItems.routineId, routineId))
			.orderBy(asc(routineChecklistItems.sortOrder)),
		db
			.select()
			.from(routineCompletions)
			.where(
				and(eq(routineCompletions.routineId, routineId), eq(routineCompletions.userId, userId))
			)
			.orderBy(desc(routineCompletions.completedAt))
			.limit(60)
	]);

	const ev = evaluateRoutine(row, todayStr);
	const effectiveTimeSlot = row.timeSlot !== 'FLEXIBLE' ? row.timeSlot : row.groupDefaultTimeSlot;

	const routineView: RoutineView = {
		id: row.id,
		name: row.name,
		description: row.description,
		groupId: row.groupId,
		sessionGroup: row.groupName,
		categoryId: resolvedCategoryId,
		categoryName: catRow?.name ?? null,
		categoryColor: catRow?.color ?? 'slate',
		focusLevel: row.focusLevel,
		timeSlot: effectiveTimeSlot,
		preferredTime: row.preferredTime,
		estimatedMinutes: row.estimatedMinutes,
		recurrenceType: row.recurrenceType,
		frequencyDays: row.frequencyDays,
		targetDaysOfWeek: row.targetDaysOfWeek,
		recurrenceLabel: describeRecurrence(row),
		activityId: row.activityId,
		activityName: row.activityName,
		lastCompletedAt: row.lastCompletedAt ? row.lastCompletedAt.toISOString() : null,
		lastCompletedDate: row.lastCompletedDate,
		postponedUntil: row.postponedUntil,
		skippedUntil: row.skippedUntil,
		pulledToDate: row.pulledToDate,
		checklistItems: checklistRows.map((c) => ({
			id: c.id,
			label: c.label,
			sortOrder: c.sortOrder
		})),
		status: ev.status,
		nextDueDate: ev.nextDueDate,
		daysOverdue: ev.daysOverdue,
		daysUntilDue: ev.daysUntilDue,
		isDueOrOverdue: ev.isDueOrOverdue,
		isPulledEarly: ev.isPulledEarly
	};

	let onTimeCount = 0;
	let durSum = 0;
	let durCount = 0;
	for (const c of completionRows) {
		if (c.onTime) onTimeCount++;
		if (c.actualDurationSeconds && c.actualDurationSeconds > 0) {
			durSum += c.actualDurationSeconds;
			durCount++;
		}
	}

	const hm = buildConsistencyHeatmap({
		completions: completionRows.map((c) => ({
			routineId: c.routineId,
			completedDate: c.completedDate
		})),
		todayStr,
		weeks: 26,
		routineId
	});

	const lastCompletedDaysAgo = row.lastCompletedDate
		? Math.max(0, diffDays(row.lastCompletedDate, todayStr))
		: null;

	return {
		routine: routineView,
		completions: completionRows.map((c) => ({
			id: c.id,
			completedAt: c.completedAt.toISOString(),
			completedDate: c.completedDate,
			actualDurationSeconds: c.actualDurationSeconds,
			onTime: c.onTime,
			notes: c.notes,
			linkedActivitySessionId: c.linkedActivitySessionId
		})),
		stats: {
			totalCompletions: completionRows.length,
			onTimeRatePercent:
				completionRows.length > 0
					? Math.round((onTimeCount / completionRows.length) * 1000) / 10
					: 100,
			averageDurationMinutes: durCount > 0 ? Math.round((durSum / durCount / 60) * 10) / 10 : null,
			currentStreak: hm.stats.currentStreak,
			longestStreak: hm.stats.longestStreak,
			lastCompletedDaysAgo
		},
		todayStr
	};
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
 * clears postpone/skip/pull flags, and creates a linked ActivitySession if configured.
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
				lastCompletedDate: todayStr,
				postponedUntil: null,
				skippedUntil: null,
				pulledToDate: null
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
				sessionGroup: routineGroups.name,
				estimatedMinutes: routines.estimatedMinutes,
				recurrenceType: routines.recurrenceType,
				frequencyDays: routines.frequencyDays,
				targetDaysOfWeek: routines.targetDaysOfWeek,
				lastCompletedDate: routines.lastCompletedDate,
				postponedUntil: routines.postponedUntil,
				skippedUntil: routines.skippedUntil,
				pulledToDate: routines.pulledToDate
			})
			.from(routines)
			.innerJoin(routineGroups, eq(routines.groupId, routineGroups.id))
			.where(and(eq(routines.userId, userId), isNull(routines.archivedAt)))
			.orderBy(asc(routineGroups.sortOrder), asc(routineGroups.name), asc(routines.name)),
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
