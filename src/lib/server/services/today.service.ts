import { and, asc, eq, gte, isNull, or } from 'drizzle-orm';
import { db } from '#lib/server/db/index.js';
import {
	activities,
	activitySessions,
	categories,
	dailyPlanItems,
	type DailyPlanType,
	type FocusLevel,
	type TimeSlot
} from '#lib/server/db/schema.js';
import type { SessionUser } from '#lib/server/auth/session.js';
import {
	computeDailyBudget,
	type CommittedBudgetItem,
	type DailyBudgetResult
} from '#lib/server/domain/budget.js';
import {
	computeDayRolloverMinutes,
	formatMinutesToHHMM,
	getDayCycleOffsetMinutes,
	isAfterMidnightInDayCycle,
	resolveActiveDay
} from '#lib/server/domain/day-cycle.js';
import {
	computeRawSecondsInRange,
	computeWallClockSecondsInRange
} from '#lib/server/domain/duration.js';
import { DEMO_USERNAME, ensureFreshDemoSessions } from './demo-seeder.service.js';
import { findUserByUsername } from './auth.service.js';
import { listActiveSessions, type ActiveSessionView } from './session.service.js';
import {
	getRoutinesPageData,
	type RoutineSessionSummary,
	type RoutineView
} from './routine.service.js';
import {
	listCompletedTodosInRange,
	listOpenTodosByActivity,
	listPlannedTodosForRange,
	type ActivityTodoView,
	type CompactTodoRef
} from './todo.service.js';
import { getSleepSummary, type SleepSummary } from './sleep.service.js';
import { listTagsForActivities, type TagRef } from './tag.service.js';
import { listRoutineTimeEntriesInRange } from './time-entries.service.js';

export interface TodayTimelineItem {
	id: string;
	kind: 'ROUTINE' | 'TODO' | 'PLAN';
	time: string; // 'HH:MM'
	dayOffsetMinutes: number;
	isAfterMidnight: boolean;
	title: string;
	subtitle: string | null;
	estimatedMinutes: number | null;
	focusLevel: FocusLevel;
	completed: boolean;
	tagIds: string[];
	activityId?: string | null;
	routineId?: string;
	todoId?: string;
	planItemId?: string;
}

export interface TodayPlanItemView {
	id: string;
	title: string;
	itemType: DailyPlanType;
	plannedMinutes: number | null;
	startTime: string | null;
	completed: boolean;
	activityId: string | null;
	activityName: string | null;
	focusLevel: FocusLevel;
	notes: string | null;
}

export interface QuickStartActivityView {
	id: string;
	name: string;
	categoryName: string | null;
	categoryColor: string;
	focusLevel: FocusLevel;
	isRunning: boolean;
	openTodos: CompactTodoRef[];
	tags: TagRef[];
}

export interface TodayCommandCenterData {
	todayStr: string;
	currentTimeHHMM: string;
	dayCycle: {
		activeDateStr: string;
		calendarDateStr: string;
		rolloverMinutes: number;
		rolloverHHMM: string;
		isAfterMidnightNow: boolean;
		currentDayOffsetMinutes: number;
	};
	tags: TagRef[];
	activityTagsById: Record<string, TagRef[]>;
	schedule: {
		wakeTime: string;
		bedTime: string;
		sleepTargetMinutes: number;
	};
	sleep: SleepSummary;
	budget: DailyBudgetResult;
	activeSessions: ActiveSessionView[];
	scheduledTimeline: TodayTimelineItem[];
	dueSessionGroups: RoutineSessionSummary[];
	standaloneDueRoutines: RoutineView[];
	standaloneUpcomingSoonRoutines: RoutineView[];
	dueRoutines: RoutineView[];
	postponedRoutines: RoutineView[];
	completedRoutinesToday: RoutineView[];
	plannedTodos: ActivityTodoView[];
	completedTodosToday: ActivityTodoView[];
	planItems: TodayPlanItemView[];
	quickActivities: QuickStartActivityView[];
}

export async function getTodayCommandCenter(user: SessionUser): Promise<TodayCommandCenterData> {
	if (user.username === DEMO_USERNAME) {
		const fullDemo = await findUserByUsername(DEMO_USERNAME);
		if (fullDemo) {
			await ensureFreshDemoSessions(fullDemo);
		}
	}

	const now = new Date();
	const dayCycle = resolveActiveDay(now, user.timezone, user.wakeTime, user.bedTime);
	const todayStr = dayCycle.activeDateStr;
	const currentTimeHHMM = dayCycle.currentTimeHHMM;
	const dayStartUtc = dayCycle.activeWindowStartUtc;
	const dayEndUtc = dayCycle.activeWindowEndUtc;

	const [
		todaySessions,
		todayRoutineEntries,
		activeSessions,
		routinesData,
		plannedTodos,
		completedTodosInWindow,
		planRows,
		sleep,
		userActivities,
		openTodosMap
	] = await Promise.all([
		db
			.select({
				startAt: activitySessions.startAt,
				endAt: activitySessions.endAt
			})
			.from(activitySessions)
			.where(
				and(
					eq(activitySessions.userId, user.id),
					or(isNull(activitySessions.endAt), gte(activitySessions.endAt, dayStartUtc))
				)
			),
		listRoutineTimeEntriesInRange(user.id, dayStartUtc, dayEndUtc),
		listActiveSessions(user.id),
		getRoutinesPageData(user.id, user.timezone, {
			activeDateStr: todayStr,
			rolloverMinutes: dayCycle.rolloverMinutes
		}),
		listPlannedTodosForRange({
			userId: user.id,
			rangeStart: todayStr,
			rangeEnd: todayStr,
			includeOverdueOpenBefore: todayStr
		}),
		listCompletedTodosInRange(user.id, dayStartUtc, dayEndUtc),
		db
			.select({
				id: dailyPlanItems.id,
				title: dailyPlanItems.title,
				itemType: dailyPlanItems.itemType,
				plannedMinutes: dailyPlanItems.plannedMinutes,
				startTime: dailyPlanItems.startTime,
				completed: dailyPlanItems.completed,
				activityId: dailyPlanItems.activityId,
				activityName: activities.name,
				activityFocus: activities.focusLevel,
				notes: dailyPlanItems.notes
			})
			.from(dailyPlanItems)
			.leftJoin(activities, eq(dailyPlanItems.activityId, activities.id))
			.where(and(eq(dailyPlanItems.userId, user.id), eq(dailyPlanItems.date, todayStr)))
			.orderBy(asc(dailyPlanItems.sortOrder), asc(dailyPlanItems.createdAt)),
		getSleepSummary(user.id, user.timezone, todayStr),
		db
			.select({
				id: activities.id,
				name: activities.name,
				categoryName: categories.name,
				categoryColor: categories.color,
				focusLevel: activities.focusLevel
			})
			.from(activities)
			.leftJoin(categories, eq(activities.categoryId, categories.id))
			.where(and(eq(activities.userId, user.id), isNull(activities.archivedAt)))
			.orderBy(asc(activities.name))
			.limit(8),
		listOpenTodosByActivity(user.id)
	]);

	const combinedTodaySpans = [...todaySessions, ...todayRoutineEntries];
	const trackedWallClockSeconds = computeWallClockSecondsInRange(
		combinedTodaySpans,
		dayStartUtc,
		dayEndUtc,
		now
	);
	const trackedRawSeconds = computeRawSecondsInRange(
		combinedTodaySpans,
		dayStartUtc,
		dayEndUtc,
		now
	);

	const completedRoutinesToday = routinesData.routines.filter(
		(r) => r.status === 'COMPLETED_TODAY'
	);

	// Merge completed todos from today (including overdue or unscheduled todos completed today)
	const completedTodoMap = new Map<string, ActivityTodoView>();
	for (const t of completedTodosInWindow) {
		completedTodoMap.set(t.id, t);
	}
	for (const t of plannedTodos) {
		if (t.status === 'DONE' && !completedTodoMap.has(t.id)) {
			completedTodoMap.set(t.id, t);
		}
	}
	const completedTodosToday = [...completedTodoMap.values()];

	const planItems: TodayPlanItemView[] = planRows.map((p) => ({
		id: p.id,
		title: p.title,
		itemType: p.itemType,
		plannedMinutes: p.plannedMinutes,
		startTime: p.startTime,
		completed: p.completed,
		activityId: p.activityId,
		activityName: p.activityName,
		focusLevel: p.activityFocus ?? (p.itemType === 'WORK_TARGET' ? 'HIGH' : 'MEDIUM'),
		notes: p.notes
	}));

	// Build committed daily workload items for budget calculator
	const committedItems: CommittedBudgetItem[] = [];
	for (const r of routinesData.dueRoutines) {
		committedItems.push({
			minutes: r.estimatedMinutes,
			focusLevel: r.focusLevel,
			completed: false
		});
	}
	for (const r of completedRoutinesToday) {
		committedItems.push({
			minutes: r.estimatedMinutes,
			focusLevel: r.focusLevel,
			completed: true
		});
	}
	for (const t of plannedTodos) {
		if (t.estimatedMinutes && t.estimatedMinutes > 0) {
			committedItems.push({
				minutes: t.estimatedMinutes,
				focusLevel: t.focusLevel,
				completed: t.status === 'DONE'
			});
		}
	}
	for (const p of planItems) {
		if (p.plannedMinutes && p.plannedMinutes > 0) {
			committedItems.push({
				minutes: p.plannedMinutes,
				focusLevel: p.focusLevel,
				completed: p.completed
			});
		}
	}

	const budget = computeDailyBudget({
		wakeTime: user.wakeTime,
		bedTime: user.bedTime,
		sleepTargetMinutes: user.sleepTargetMinutes,
		loggedSleepMinutes: sleep.todayLog?.durationMinutes ?? null,
		trackedWallClockSeconds,
		trackedRawSeconds,
		committedItems
	});

	const allRelevantActivityIds = [
		...new Set([
			...userActivities.map((a) => a.id),
			...plannedTodos.map((t) => t.activityId),
			...planItems.map((p) => p.activityId).filter((id): id is string => Boolean(id))
		])
	];
	const actTagsMap = await listTagsForActivities(user.id, allRelevantActivityIds);
	const activityTagsById: Record<string, TagRef[]> = {};
	for (const [aid, list] of actTagsMap.entries()) {
		activityTagsById[aid] = list;
	}

	// If user's default schedule is pre-midnight, still adapt timeline ordering
	// when today's logged sleep shows an overnight schedule (e.g. woke at 13:00 after bed at 04:00).
	const loggedRolloverMinutes =
		sleep.todayLog?.wakeTimeLabel && sleep.todayLog?.bedTimeLabel
			? computeDayRolloverMinutes(sleep.todayLog.wakeTimeLabel, sleep.todayLog.bedTimeLabel)
			: 0;
	const timelineRolloverMinutes =
		dayCycle.rolloverMinutes > 0 ? dayCycle.rolloverMinutes : loggedRolloverMinutes;
	const timelineRolloverHHMM = formatMinutesToHHMM(timelineRolloverMinutes);
	const currentDayOffsetMinutes = getDayCycleOffsetMinutes(
		currentTimeHHMM,
		timelineRolloverMinutes
	);

	// Build chronological time-anchored timeline ordered by the user's waking day cycle
	const scheduledTimeline: TodayTimelineItem[] = [];
	for (const r of [...routinesData.dueRoutines, ...completedRoutinesToday]) {
		if (r.preferredTime) {
			scheduledTimeline.push({
				id: `routine:${r.id}`,
				kind: 'ROUTINE',
				time: r.preferredTime,
				dayOffsetMinutes: getDayCycleOffsetMinutes(r.preferredTime, timelineRolloverMinutes),
				isAfterMidnight: isAfterMidnightInDayCycle(r.preferredTime, timelineRolloverMinutes),
				title: r.name,
				subtitle: r.sessionGroup,
				estimatedMinutes: r.estimatedMinutes,
				focusLevel: r.focusLevel,
				completed: r.status === 'COMPLETED_TODAY',
				tagIds: r.tags.map((t) => t.id),
				routineId: r.id
			});
		}
	}
	for (const t of plannedTodos) {
		if (t.preferredTime) {
			scheduledTimeline.push({
				id: `todo:${t.id}`,
				kind: 'TODO',
				time: t.preferredTime,
				dayOffsetMinutes: getDayCycleOffsetMinutes(t.preferredTime, timelineRolloverMinutes),
				isAfterMidnight: isAfterMidnightInDayCycle(t.preferredTime, timelineRolloverMinutes),
				title: t.title,
				subtitle: t.activityName,
				estimatedMinutes: t.estimatedMinutes,
				focusLevel: t.focusLevel,
				completed: t.status === 'DONE',
				tagIds: (actTagsMap.get(t.activityId) ?? []).map((tag) => tag.id),
				activityId: t.activityId,
				todoId: t.id
			});
		}
	}
	for (const p of planItems) {
		if (p.startTime) {
			scheduledTimeline.push({
				id: `plan:${p.id}`,
				kind: 'PLAN',
				time: p.startTime,
				dayOffsetMinutes: getDayCycleOffsetMinutes(p.startTime, timelineRolloverMinutes),
				isAfterMidnight: isAfterMidnightInDayCycle(p.startTime, timelineRolloverMinutes),
				title: p.title,
				subtitle: p.activityName ?? p.itemType,
				estimatedMinutes: p.plannedMinutes,
				focusLevel: p.focusLevel,
				completed: p.completed,
				tagIds: p.activityId ? (actTagsMap.get(p.activityId) ?? []).map((tag) => tag.id) : [],
				activityId: p.activityId,
				planItemId: p.id
			});
		}
	}
	scheduledTimeline.sort(
		(a, b) => a.dayOffsetMinutes - b.dayOffsetMinutes || a.title.localeCompare(b.title)
	);

	const activeIds = new Set(activeSessions.map((s) => s.activityId));
	const dueSessionGroups = routinesData.sessionSummaries.filter((s) => s.dueTasks > 0);

	// Order groups by timeSlot affinity
	const slotOrder: Record<TimeSlot, number> = {
		MORNING: 0,
		AFTERNOON: 1,
		EVENING: 2,
		FLEXIBLE: 3
	};
	dueSessionGroups.sort((a, b) => slotOrder[a.defaultTimeSlot] - slotOrder[b.defaultTimeSlot]);

	return {
		todayStr,
		currentTimeHHMM,
		dayCycle: {
			activeDateStr: dayCycle.activeDateStr,
			calendarDateStr: dayCycle.calendarDateStr,
			rolloverMinutes: timelineRolloverMinutes,
			rolloverHHMM: timelineRolloverHHMM,
			isAfterMidnightNow: dayCycle.isAfterMidnightNow,
			currentDayOffsetMinutes
		},
		tags: routinesData.tags,
		activityTagsById,
		schedule: {
			wakeTime: user.wakeTime,
			bedTime: user.bedTime,
			sleepTargetMinutes: user.sleepTargetMinutes
		},
		sleep,
		budget,
		activeSessions,
		scheduledTimeline,
		dueSessionGroups,
		standaloneDueRoutines: routinesData.standaloneDueRoutines,
		standaloneUpcomingSoonRoutines: routinesData.standaloneUpcomingSoonRoutines,
		dueRoutines: routinesData.dueRoutines,
		postponedRoutines: routinesData.postponedRoutines,
		completedRoutinesToday,
		plannedTodos,
		completedTodosToday,
		planItems,
		quickActivities: userActivities.map((a) => ({
			id: a.id,
			name: a.name,
			categoryName: a.categoryName,
			categoryColor: a.categoryColor ?? 'slate',
			focusLevel: a.focusLevel,
			isRunning: activeIds.has(a.id),
			openTodos: openTodosMap.get(a.id) ?? [],
			tags: actTagsMap.get(a.id) ?? []
		}))
	};
}
