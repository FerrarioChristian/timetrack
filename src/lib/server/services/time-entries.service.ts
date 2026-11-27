import { and, asc, eq, gte, inArray, isNull, lte } from 'drizzle-orm';
import { db } from '#lib/server/db/index.js';
import {
	activities,
	categories,
	routineCompletions,
	routineGroupMemberships,
	routineGroups,
	routines,
	type FocusLevel
} from '#lib/server/db/schema.js';
import { resolveRoutineCategoryId } from './routine.service.js';

export interface RoutineTimeEntry {
	id: string;
	routineId: string;
	routineName: string;
	categoryId: string | null;
	categoryName: string | null;
	categoryColor: string;
	focusLevel: FocusLevel;
	startAt: Date;
	endAt: Date;
	durationSeconds: number;
	isEstimated: boolean;
}

/**
 * Returns routine completions within [rangeStartUtc, rangeEndUtc] as first-class time intervals,
 * excluding completions that already created a linked `activity_sessions` row (preventing double-counting).
 *
 * Uses `actualDurationSeconds` when timed, otherwise falls back to `estimatedMinutes * 60`
 * so quick-completed routines count accurately toward daily/weekly time, category, and focus stats.
 */
export async function listRoutineTimeEntriesInRange(
	userId: string,
	rangeStartUtc: Date,
	rangeEndUtc: Date
): Promise<RoutineTimeEntry[]> {
	// Cushion upper bound by 12h so a completion finishing slightly after rangeEndUtc whose start overlaps is caught
	const fetchEndUtc = new Date(rangeEndUtc.getTime() + 12 * 60 * 60 * 1000);

	const [rows, categoryRows] = await Promise.all([
		db
			.select({
				id: routineCompletions.id,
				routineId: routineCompletions.routineId,
				completedAt: routineCompletions.completedAt,
				actualDurationSeconds: routineCompletions.actualDurationSeconds,
				routineName: routines.name,
				routineCategoryId: routines.categoryId,
				estimatedMinutes: routines.estimatedMinutes,
				focusLevel: routines.focusLevel,
				activityCategoryId: activities.categoryId
			})
			.from(routineCompletions)
			.innerJoin(routines, eq(routineCompletions.routineId, routines.id))
			.leftJoin(activities, eq(routines.activityId, activities.id))
			.where(
				and(
					eq(routineCompletions.userId, userId),
					isNull(routineCompletions.linkedActivitySessionId),
					gte(routineCompletions.completedAt, rangeStartUtc),
					lte(routineCompletions.completedAt, fetchEndUtc)
				)
			),
		db
			.select({ id: categories.id, name: categories.name, color: categories.color })
			.from(categories)
			.where(eq(categories.userId, userId))
	]);

	if (rows.length === 0) return [];

	const routineIds = [...new Set(rows.map((r) => r.routineId))];
	const membershipRows = await db
		.select({
			routineId: routineGroupMemberships.routineId,
			groupCategoryId: routineGroups.categoryId
		})
		.from(routineGroupMemberships)
		.innerJoin(routineGroups, eq(routineGroupMemberships.groupId, routineGroups.id))
		.where(
			and(inArray(routineGroupMemberships.routineId, routineIds), eq(routineGroups.userId, userId))
		)
		.orderBy(asc(routineGroups.sortOrder), asc(routineGroups.name));

	const groupsByRoutine = new Map<string, Array<{ categoryId: string | null }>>();
	for (const m of membershipRows) {
		const list = groupsByRoutine.get(m.routineId) ?? [];
		list.push({ categoryId: m.groupCategoryId });
		groupsByRoutine.set(m.routineId, list);
	}

	const categoryMap = new Map(categoryRows.map((c) => [c.id, c]));
	const entries: RoutineTimeEntry[] = [];

	for (const r of rows) {
		const hasActual = r.actualDurationSeconds !== null && r.actualDurationSeconds > 0;
		const durationSeconds = hasActual ? r.actualDurationSeconds! : r.estimatedMinutes * 60;
		if (durationSeconds <= 0) continue;

		const endAt = r.completedAt;
		const startAt = new Date(endAt.getTime() - durationSeconds * 1000);
		if (startAt >= rangeEndUtc || endAt <= rangeStartUtc) continue;

		const resolvedCategoryId = resolveRoutineCategoryId({
			routineCategoryId: r.routineCategoryId,
			groups: groupsByRoutine.get(r.routineId) ?? [],
			activityCategoryId: r.activityCategoryId
		});
		const cat = resolvedCategoryId ? categoryMap.get(resolvedCategoryId) : null;

		entries.push({
			id: r.id,
			routineId: r.routineId,
			routineName: r.routineName,
			categoryId: resolvedCategoryId,
			categoryName: cat?.name ?? null,
			categoryColor: cat?.color ?? 'slate',
			focusLevel: r.focusLevel,
			startAt,
			endAt,
			durationSeconds,
			isEstimated: !hasActual
		});
	}

	return entries;
}
