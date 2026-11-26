import { and, eq, gte, isNull, or } from 'drizzle-orm';
import { db } from '#lib/server/db/index.js';
import {
	activities,
	activitySessions,
	activityTodos,
	categories,
	type FocusLevel,
	type TodoStatus
} from '#lib/server/db/schema.js';
import type { SessionUser } from '#lib/server/auth/session.js';
import {
	clipSessionSecondsToRange,
	computeWallClockSecondsInRange
} from '#lib/server/domain/duration.js';
import type { CategoryBreakdownItem } from '#lib/server/domain/stats.js';
import { addDays, startOfIsoWeek, toLocalDateString, zonedDateTimeToUtc } from '#lib/utils/date.js';
import { getRoutinesPageData, type RoutineStatsView } from './routine.service.js';
import { getSleepSummary, type SleepSummary } from './sleep.service.js';
import type { HeatmapCompletionInput } from '#lib/domain/heatmap.js';

export type StatsPeriod = 'today' | 'week' | 'month';

export interface FocusBreakdownItem {
	level: FocusLevel;
	seconds: number;
	hours: number;
	percent: number;
}

export interface TopActivityStat {
	id: string;
	name: string;
	categoryName: string | null;
	categoryColor: string;
	focusLevel: FocusLevel;
	seconds: number;
	sessionCount: number;
}

export interface TopTodoStat {
	id: string;
	title: string;
	activityId: string;
	activityName: string;
	status: TodoStatus;
	seconds: number;
}

export interface StatisticsPageData {
	period: StatsPeriod;
	todayStr: string;
	sleepTargetMinutes: number;
	wallClockSeconds: number;
	rawAttributedSeconds: number;
	multitaskedBonusSeconds: number;
	categoryBreakdown: CategoryBreakdownItem[];
	focusBreakdown: FocusBreakdownItem[];
	topActivities: TopActivityStat[];
	topTodos: TopTodoStat[];
	routineStats: RoutineStatsView;
	heatmapRawCompletions: HeatmapCompletionInput[];
	heatmapRoutines: Array<{ id: string; name: string; sessionGroup: string }>;
	sleep: SleepSummary;
}

export async function getStatisticsPageData(
	user: SessionUser,
	period: StatsPeriod
): Promise<StatisticsPageData> {
	const now = new Date();
	const todayStr = toLocalDateString(now, user.timezone);
	const tomorrowStr = addDays(todayStr, 1);

	let rangeStartStr: string;
	if (period === 'today') {
		rangeStartStr = todayStr;
	} else if (period === 'month') {
		rangeStartStr = addDays(todayStr, -29);
	} else {
		rangeStartStr = startOfIsoWeek(todayStr);
	}

	const rangeStartUtc = zonedDateTimeToUtc(rangeStartStr, 0, 0, 0, user.timezone);
	const rangeEndUtc = zonedDateTimeToUtc(tomorrowStr, 0, 0, 0, user.timezone);

	const [sessionRows, routinesData, sleep] = await Promise.all([
		db
			.select({
				id: activitySessions.id,
				activityId: activitySessions.activityId,
				activityName: activities.name,
				activityFocus: activities.focusLevel,
				categoryId: activities.categoryId,
				categoryName: categories.name,
				categoryColor: categories.color,
				todoId: activitySessions.todoId,
				todoTitle: activityTodos.title,
				todoStatus: activityTodos.status,
				todoFocusOverride: activityTodos.focusLevelOverride,
				startAt: activitySessions.startAt,
				endAt: activitySessions.endAt
			})
			.from(activitySessions)
			.innerJoin(activities, eq(activitySessions.activityId, activities.id))
			.leftJoin(categories, eq(activities.categoryId, categories.id))
			.leftJoin(activityTodos, eq(activitySessions.todoId, activityTodos.id))
			.where(
				and(
					eq(activitySessions.userId, user.id),
					or(isNull(activitySessions.endAt), gte(activitySessions.endAt, rangeStartUtc))
				)
			),
		getRoutinesPageData(user.id, user.timezone),
		getSleepSummary(user.id, user.timezone, todayStr)
	]);

	const wallClockSeconds = computeWallClockSecondsInRange(
		sessionRows,
		rangeStartUtc,
		rangeEndUtc,
		now
	);

	let rawAttributedSeconds = 0;
	const byCategory = new Map<
		string,
		{ categoryId: string | null; categoryName: string; color: string; seconds: number }
	>();
	const byFocus: Record<FocusLevel, number> = { HIGH: 0, MEDIUM: 0, LOW: 0 };
	const byActivity = new Map<string, TopActivityStat>();
	const byTodo = new Map<string, TopTodoStat>();

	for (const s of sessionRows) {
		const sec = clipSessionSecondsToRange(s, rangeStartUtc, rangeEndUtc, now);
		if (sec <= 0) continue;

		rawAttributedSeconds += sec;
		const effFocus = s.todoFocusOverride ?? s.activityFocus;
		byFocus[effFocus] += sec;

		const catKey = s.categoryId ?? '__uncategorized__';
		const catEntry = byCategory.get(catKey);
		if (catEntry) {
			catEntry.seconds += sec;
		} else {
			byCategory.set(catKey, {
				categoryId: s.categoryId,
				categoryName: s.categoryName ?? 'Uncategorized',
				color: s.categoryColor ?? 'slate',
				seconds: sec
			});
		}

		const actEntry = byActivity.get(s.activityId);
		if (actEntry) {
			actEntry.seconds += sec;
			actEntry.sessionCount += 1;
		} else {
			byActivity.set(s.activityId, {
				id: s.activityId,
				name: s.activityName,
				categoryName: s.categoryName,
				categoryColor: s.categoryColor ?? 'slate',
				focusLevel: s.activityFocus,
				seconds: sec,
				sessionCount: 1
			});
		}

		if (s.todoId && s.todoTitle) {
			const todoEntry = byTodo.get(s.todoId);
			if (todoEntry) {
				todoEntry.seconds += sec;
			} else {
				byTodo.set(s.todoId, {
					id: s.todoId,
					title: s.todoTitle,
					activityId: s.activityId,
					activityName: s.activityName,
					status: s.todoStatus ?? 'OPEN',
					seconds: sec
				});
			}
		}
	}

	const categoryBreakdown: CategoryBreakdownItem[] = Array.from(byCategory.values())
		.map((item) => ({
			...item,
			hours: Math.round((item.seconds / 3600) * 100) / 100
		}))
		.sort((a, b) => b.seconds - a.seconds);

	const focusTotal = Math.max(1, byFocus.HIGH + byFocus.MEDIUM + byFocus.LOW);
	const focusBreakdown: FocusBreakdownItem[] = (['HIGH', 'MEDIUM', 'LOW'] as FocusLevel[]).map(
		(level) => ({
			level,
			seconds: byFocus[level],
			hours: Math.round((byFocus[level] / 3600) * 100) / 100,
			percent: rawAttributedSeconds > 0 ? Math.round((byFocus[level] / focusTotal) * 100) : 0
		})
	);

	return {
		period,
		todayStr,
		sleepTargetMinutes: user.sleepTargetMinutes,
		wallClockSeconds,
		rawAttributedSeconds,
		multitaskedBonusSeconds: Math.max(0, rawAttributedSeconds - wallClockSeconds),
		categoryBreakdown,
		focusBreakdown,
		topActivities: Array.from(byActivity.values())
			.sort((a, b) => b.seconds - a.seconds)
			.slice(0, 10),
		topTodos: Array.from(byTodo.values())
			.sort((a, b) => b.seconds - a.seconds)
			.slice(0, 10),
		routineStats: routinesData.stats,
		heatmapRawCompletions: routinesData.heatmapRawCompletions,
		heatmapRoutines: routinesData.routines.map((r) => ({
			id: r.id,
			name: r.name,
			sessionGroup: r.sessionGroup
		})),
		sleep
	};
}
