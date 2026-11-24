import { and, desc, eq, isNull } from 'drizzle-orm';
import { db } from '#lib/server/db/index.js';
import { activities, activitySessions, categories } from '#lib/server/db/schema.js';

export interface ActiveSessionView {
	id: string;
	activityId: string;
	activityName: string;
	categoryName: string | null;
	categoryColor: string;
	startAt: string;
}

export async function listActiveSessions(userId: string): Promise<ActiveSessionView[]> {
	const rows = await db
		.select({
			id: activitySessions.id,
			activityId: activitySessions.activityId,
			activityName: activities.name,
			categoryName: categories.name,
			categoryColor: categories.color,
			startAt: activitySessions.startAt
		})
		.from(activitySessions)
		.innerJoin(activities, eq(activitySessions.activityId, activities.id))
		.leftJoin(categories, eq(activities.categoryId, categories.id))
		.where(and(eq(activitySessions.userId, userId), isNull(activitySessions.endAt)))
		.orderBy(desc(activitySessions.startAt));

	return rows.map((r) => ({
		id: r.id,
		activityId: r.activityId,
		activityName: r.activityName,
		categoryName: r.categoryName,
		categoryColor: r.categoryColor ?? 'slate',
		startAt: r.startAt.toISOString()
	}));
}

export async function startActivitySession(
	userId: string,
	activityId: string
): Promise<{ ok: true; sessionId: string } | { ok: false; error: 'NOT_FOUND' | 'ALREADY_ACTIVE' }> {
	const [activity] = await db
		.select({ id: activities.id })
		.from(activities)
		.where(and(eq(activities.id, activityId), eq(activities.userId, userId)))
		.limit(1);

	if (!activity) return { ok: false, error: 'NOT_FOUND' };

	const [existing] = await db
		.select({ id: activitySessions.id })
		.from(activitySessions)
		.where(
			and(
				eq(activitySessions.userId, userId),
				eq(activitySessions.activityId, activityId),
				isNull(activitySessions.endAt)
			)
		)
		.limit(1);

	if (existing) return { ok: false, error: 'ALREADY_ACTIVE' };

	const [created] = await db
		.insert(activitySessions)
		.values({
			userId,
			activityId,
			startAt: new Date(),
			endAt: null
		})
		.returning({ id: activitySessions.id });

	return { ok: true, sessionId: created.id };
}

export async function stopActivitySession(
	userId: string,
	activityId: string
): Promise<{ ok: true; sessionId: string } | { ok: false; error: 'NOT_ACTIVE' }> {
	const [active] = await db
		.select({ id: activitySessions.id, startAt: activitySessions.startAt })
		.from(activitySessions)
		.where(
			and(
				eq(activitySessions.userId, userId),
				eq(activitySessions.activityId, activityId),
				isNull(activitySessions.endAt)
			)
		)
		.limit(1);

	if (!active) return { ok: false, error: 'NOT_ACTIVE' };

	const now = new Date();
	const endAt = now.getTime() < active.startAt.getTime() ? active.startAt : now;

	await db
		.update(activitySessions)
		.set({ endAt })
		.where(and(eq(activitySessions.id, active.id), eq(activitySessions.userId, userId)));

	return { ok: true, sessionId: active.id };
}

export async function addManualSession(
	userId: string,
	input: {
		activityId: string;
		startAt: Date;
		endAt: Date;
		notes?: string | null;
	}
): Promise<{ ok: true; sessionId: string } | { ok: false; error: 'NOT_FOUND' | 'INVALID_RANGE' }> {
	if (input.endAt.getTime() < input.startAt.getTime()) {
		return { ok: false, error: 'INVALID_RANGE' };
	}

	const [activity] = await db
		.select({ id: activities.id })
		.from(activities)
		.where(and(eq(activities.id, input.activityId), eq(activities.userId, userId)))
		.limit(1);

	if (!activity) return { ok: false, error: 'NOT_FOUND' };

	const [created] = await db
		.insert(activitySessions)
		.values({
			userId,
			activityId: input.activityId,
			startAt: input.startAt,
			endAt: input.endAt,
			notes: input.notes?.trim() || null
		})
		.returning({ id: activitySessions.id });

	return { ok: true, sessionId: created.id };
}

export async function updateSession(
	userId: string,
	sessionId: string,
	input: {
		startAt: Date;
		endAt: Date;
		notes?: string | null;
	}
): Promise<{ ok: true } | { ok: false; error: 'NOT_FOUND' | 'INVALID_RANGE' }> {
	if (input.endAt.getTime() < input.startAt.getTime()) {
		return { ok: false, error: 'INVALID_RANGE' };
	}

	const updated = await db
		.update(activitySessions)
		.set({
			startAt: input.startAt,
			endAt: input.endAt,
			notes: input.notes?.trim() || null
		})
		.where(and(eq(activitySessions.id, sessionId), eq(activitySessions.userId, userId)))
		.returning({ id: activitySessions.id });

	if (updated.length === 0) return { ok: false, error: 'NOT_FOUND' };
	return { ok: true };
}

export async function deleteSession(
	userId: string,
	sessionId: string
): Promise<{ ok: true } | { ok: false; error: 'NOT_FOUND' }> {
	const deleted = await db
		.delete(activitySessions)
		.where(and(eq(activitySessions.id, sessionId), eq(activitySessions.userId, userId)))
		.returning({ id: activitySessions.id });

	if (deleted.length === 0) return { ok: false, error: 'NOT_FOUND' };
	return { ok: true };
}
