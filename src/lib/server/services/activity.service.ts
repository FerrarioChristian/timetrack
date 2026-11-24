import { and, asc, desc, eq } from 'drizzle-orm';
import { db } from '#lib/server/db/index.js';
import { activities, activitySessions, categories } from '#lib/server/db/schema.js';
import { clipSessionSecondsToRange } from '#lib/server/domain/duration.js';
import {
	computeActivityDetailStats,
	type ActivityDetailStats
} from '#lib/server/domain/stats.js';
import {
	addDays,
	startOfIsoWeek,
	toLocalDateString,
	zonedDateTimeToUtc
} from '#lib/utils/date.js';
import { getOrCreateCategory } from './category.service.js';

export interface ActivitySummaryItem {
	id: string;
	name: string;
	description: string | null;
	categoryId: string | null;
	categoryName: string | null;
	categoryColor: string;
	archivedAt: string | null;
	activeSessionStartAt: string | null;
	weekSeconds: number;
	totalSeconds: number;
}

export interface ActivitySessionRow {
	id: string;
	startAt: string;
	endAt: string | null;
	durationSeconds: number;
	notes: string | null;
}

export interface ActivityDetailView {
	id: string;
	name: string;
	description: string | null;
	categoryId: string | null;
	categoryName: string | null;
	categoryColor: string;
	archivedAt: string | null;
	activeSessionStartAt: string | null;
	stats: ActivityDetailStats;
	sessions: ActivitySessionRow[];
}

export async function listActivitiesWithSummary(
	userId: string,
	timeZone: string
): Promise<ActivitySummaryItem[]> {
	const now = new Date();
	const todayStr = toLocalDateString(now, timeZone);
	const mondayStr = startOfIsoWeek(todayStr);
	const weekStartUtc = zonedDateTimeToUtc(mondayStr, 0, 0, 0, timeZone);
	const weekEndUtc = zonedDateTimeToUtc(addDays(mondayStr, 7), 0, 0, 0, timeZone);

	const [actRows, sessionRows] = await Promise.all([
		db
			.select({
				id: activities.id,
				name: activities.name,
				description: activities.description,
				categoryId: activities.categoryId,
				categoryName: categories.name,
				categoryColor: categories.color,
				archivedAt: activities.archivedAt
			})
			.from(activities)
			.leftJoin(categories, eq(activities.categoryId, categories.id))
			.where(eq(activities.userId, userId))
			.orderBy(asc(activities.name)),
		db
			.select({
				activityId: activitySessions.activityId,
				startAt: activitySessions.startAt,
				endAt: activitySessions.endAt
			})
			.from(activitySessions)
			.where(eq(activitySessions.userId, userId))
	]);

	const agg = new Map<
		string,
		{ activeStart: string | null; weekSec: number; totalSec: number }
	>();

	for (const s of sessionRows) {
		let entry = agg.get(s.activityId);
		if (!entry) {
			entry = { activeStart: null, weekSec: 0, totalSec: 0 };
			agg.set(s.activityId, entry);
		}
		if (s.endAt === null) {
			entry.activeStart = s.startAt.toISOString();
		}
		const end = s.endAt ?? now;
		entry.totalSec += Math.max(0, Math.floor((end.getTime() - s.startAt.getTime()) / 1000));
		entry.weekSec += clipSessionSecondsToRange(s, weekStartUtc, weekEndUtc, now);
	}

	return actRows.map((a) => {
		const aStats = agg.get(a.id);
		return {
			id: a.id,
			name: a.name,
			description: a.description,
			categoryId: a.categoryId,
			categoryName: a.categoryName,
			categoryColor: a.categoryColor ?? 'slate',
			archivedAt: a.archivedAt ? a.archivedAt.toISOString() : null,
			activeSessionStartAt: aStats?.activeStart ?? null,
			weekSeconds: aStats?.weekSec ?? 0,
			totalSeconds: aStats?.totalSec ?? 0
		};
	});
}

export async function getActivityDetails(
	userId: string,
	activityId: string,
	timeZone: string
): Promise<ActivityDetailView | null> {
	const [act] = await db
		.select({
			id: activities.id,
			name: activities.name,
			description: activities.description,
			categoryId: activities.categoryId,
			categoryName: categories.name,
			categoryColor: categories.color,
			archivedAt: activities.archivedAt
		})
		.from(activities)
		.leftJoin(categories, eq(activities.categoryId, categories.id))
		.where(and(eq(activities.id, activityId), eq(activities.userId, userId)))
		.limit(1);

	if (!act) return null;

	const sessionRows = await db
		.select({
			id: activitySessions.id,
			startAt: activitySessions.startAt,
			endAt: activitySessions.endAt,
			notes: activitySessions.notes
		})
		.from(activitySessions)
		.where(
			and(eq(activitySessions.activityId, activityId), eq(activitySessions.userId, userId))
		)
		.orderBy(desc(activitySessions.startAt));

	const now = new Date();
	const activeRow = sessionRows.find((s) => s.endAt === null);
	const stats = computeActivityDetailStats({ sessions: sessionRows, timeZone, now });

	return {
		id: act.id,
		name: act.name,
		description: act.description,
		categoryId: act.categoryId,
		categoryName: act.categoryName,
		categoryColor: act.categoryColor ?? 'slate',
		archivedAt: act.archivedAt ? act.archivedAt.toISOString() : null,
		activeSessionStartAt: activeRow ? activeRow.startAt.toISOString() : null,
		stats,
		sessions: sessionRows.map((s) => {
			const end = s.endAt ?? now;
			return {
				id: s.id,
				startAt: s.startAt.toISOString(),
				endAt: s.endAt ? s.endAt.toISOString() : null,
				durationSeconds: Math.max(0, Math.floor((end.getTime() - s.startAt.getTime()) / 1000)),
				notes: s.notes
			};
		})
	};
}

async function resolveCategoryIdForUser(
	userId: string,
	categoryId: string | null | undefined,
	newCategoryName: string | null | undefined
): Promise<string | null> {
	if (newCategoryName && newCategoryName.trim().length > 0) {
		return getOrCreateCategory(userId, newCategoryName);
	}
	if (!categoryId) return null;

	const [owned] = await db
		.select({ id: categories.id })
		.from(categories)
		.where(and(eq(categories.id, categoryId), eq(categories.userId, userId)))
		.limit(1);

	return owned ? owned.id : null;
}

export async function createActivity(
	userId: string,
	input: {
		name: string;
		description?: string | null;
		categoryId?: string | null;
		newCategoryName?: string | null;
	}
): Promise<{ id: string }> {
	const resolvedCategoryId = await resolveCategoryIdForUser(
		userId,
		input.categoryId,
		input.newCategoryName
	);

	const [created] = await db
		.insert(activities)
		.values({
			userId,
			name: input.name.trim(),
			description: input.description?.trim() || null,
			categoryId: resolvedCategoryId
		})
		.returning({ id: activities.id });

	return { id: created.id };
}

export async function updateActivity(
	userId: string,
	activityId: string,
	input: {
		name: string;
		description?: string | null;
		categoryId?: string | null;
		newCategoryName?: string | null;
	}
): Promise<{ ok: true } | { ok: false; error: 'NOT_FOUND' }> {
	const resolvedCategoryId = await resolveCategoryIdForUser(
		userId,
		input.categoryId,
		input.newCategoryName
	);

	const updated = await db
		.update(activities)
		.set({
			name: input.name.trim(),
			description: input.description?.trim() || null,
			categoryId: resolvedCategoryId
		})
		.where(and(eq(activities.id, activityId), eq(activities.userId, userId)))
		.returning({ id: activities.id });

	if (updated.length === 0) return { ok: false, error: 'NOT_FOUND' };
	return { ok: true };
}

export async function setActivityArchived(
	userId: string,
	activityId: string,
	archived: boolean
): Promise<{ ok: true } | { ok: false; error: 'NOT_FOUND' }> {
	const updated = await db
		.update(activities)
		.set({ archivedAt: archived ? new Date() : null })
		.where(and(eq(activities.id, activityId), eq(activities.userId, userId)))
		.returning({ id: activities.id });

	if (updated.length === 0) return { ok: false, error: 'NOT_FOUND' };
	return { ok: true };
}

export async function deleteActivity(
	userId: string,
	activityId: string
): Promise<{ ok: true } | { ok: false; error: 'NOT_FOUND' }> {
	const deleted = await db
		.delete(activities)
		.where(and(eq(activities.id, activityId), eq(activities.userId, userId)))
		.returning({ id: activities.id });

	if (deleted.length === 0) return { ok: false, error: 'NOT_FOUND' };
	return { ok: true };
}
