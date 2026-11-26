import { and, asc, eq, gte, isNull, or } from 'drizzle-orm';
import { db } from '#lib/server/db/index.js';
import {
	activities,
	activitySessions,
	categories,
	routineGroups,
	routines
} from '#lib/server/db/schema.js';
import { computeDashboardStats, type DashboardStats } from '#lib/server/domain/stats.js';
import { evaluateRoutine, type RoutineStatus } from '#lib/server/domain/recurrence.js';
import { addDays, startOfIsoWeek, toLocalDateString, zonedDateTimeToUtc } from '#lib/utils/date.js';
import { listActiveSessions, type ActiveSessionView } from './session.service.js';
import { DEMO_USERNAME, ensureFreshDemoSessions } from './demo-seeder.service.js';
import { findUserByUsername } from './auth.service.js';

export interface DashboardDueRoutine {
	id: string;
	name: string;
	sessionGroup: string;
	estimatedMinutes: number;
	status: RoutineStatus;
	daysOverdue: number;
}

export interface DashboardOverview {
	stats: DashboardStats;
	activeSessions: ActiveSessionView[];
	routineSummary: {
		dueTodayCount: number;
		overdueCount: number;
		completedTodayCount: number;
		totalEstimatedMinutesDue: number;
	};
	dueRoutines: DashboardDueRoutine[];
	quickActivities: Array<{
		id: string;
		name: string;
		categoryName: string | null;
		categoryColor: string;
		isRunning: boolean;
	}>;
}

export async function getDashboardOverview(user: {
	id: string;
	username: string;
	timezone: string;
}): Promise<DashboardOverview> {
	if (user.username === DEMO_USERNAME) {
		const fullDemo = await findUserByUsername(DEMO_USERNAME);
		if (fullDemo) {
			await ensureFreshDemoSessions(fullDemo);
		}
	}

	const now = new Date();
	const todayStr = toLocalDateString(now, user.timezone);
	const mondayStr = startOfIsoWeek(todayStr);
	// Start 1 day before Monday to capture Sunday-night sessions crossing into Monday
	const fetchFromUtc = zonedDateTimeToUtc(addDays(mondayStr, -1), 0, 0, 0, user.timezone);

	const [sessionRows, activeSessions, userRoutines, userActivities] = await Promise.all([
		db
			.select({
				id: activitySessions.id,
				activityId: activitySessions.activityId,
				categoryId: activities.categoryId,
				categoryName: categories.name,
				categoryColor: categories.color,
				startAt: activitySessions.startAt,
				endAt: activitySessions.endAt
			})
			.from(activitySessions)
			.innerJoin(activities, eq(activitySessions.activityId, activities.id))
			.leftJoin(categories, eq(activities.categoryId, categories.id))
			.where(
				and(
					eq(activitySessions.userId, user.id),
					or(isNull(activitySessions.endAt), gte(activitySessions.endAt, fetchFromUtc))
				)
			),
		listActiveSessions(user.id),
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
			.where(and(eq(routines.userId, user.id), isNull(routines.archivedAt)))
			.orderBy(asc(routineGroups.sortOrder), asc(routineGroups.name), asc(routines.name)),
		db
			.select({
				id: activities.id,
				name: activities.name,
				categoryName: categories.name,
				categoryColor: categories.color
			})
			.from(activities)
			.leftJoin(categories, eq(activities.categoryId, categories.id))
			.where(and(eq(activities.userId, user.id), isNull(activities.archivedAt)))
			.orderBy(asc(activities.name))
			.limit(6)
	]);

	const stats = computeDashboardStats({
		sessions: sessionRows,
		timeZone: user.timezone,
		now
	});

	let dueTodayCount = 0;
	let overdueCount = 0;
	let completedTodayCount = 0;
	let totalEstimatedMinutesDue = 0;
	const dueRoutines: DashboardDueRoutine[] = [];

	for (const r of userRoutines) {
		const ev = evaluateRoutine(r, todayStr);
		if (ev.status === 'COMPLETED_TODAY') {
			completedTodayCount++;
		} else if (ev.status === 'OVERDUE' || ev.status === 'DUE_TODAY') {
			if (ev.status === 'OVERDUE') overdueCount++;
			dueTodayCount++;
			totalEstimatedMinutesDue += r.estimatedMinutes;
			dueRoutines.push({
				id: r.id,
				name: r.name,
				sessionGroup: r.sessionGroup,
				estimatedMinutes: r.estimatedMinutes,
				status: ev.status,
				daysOverdue: ev.daysOverdue
			});
		}
	}

	dueRoutines.sort(
		(a, b) => b.daysOverdue - a.daysOverdue || a.sessionGroup.localeCompare(b.sessionGroup)
	);

	const activeActivityIds = new Set(activeSessions.map((s) => s.activityId));

	return {
		stats,
		activeSessions,
		routineSummary: {
			dueTodayCount,
			overdueCount,
			completedTodayCount,
			totalEstimatedMinutesDue
		},
		dueRoutines: dueRoutines.slice(0, 6),
		quickActivities: userActivities.map((a) => ({
			id: a.id,
			name: a.name,
			categoryName: a.categoryName,
			categoryColor: a.categoryColor ?? 'slate',
			isRunning: activeActivityIds.has(a.id)
		}))
	};
}
