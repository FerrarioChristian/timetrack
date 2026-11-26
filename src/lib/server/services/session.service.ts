import { and, desc, eq, inArray, isNull } from 'drizzle-orm';
import { db } from '#lib/server/db/index.js';
import {
	activities,
	activitySessions,
	activityTodos,
	categories,
	type FocusLevel
} from '#lib/server/db/schema.js';

export interface ActiveSessionView {
	id: string;
	activityId: string;
	activityName: string;
	categoryName: string | null;
	categoryColor: string;
	focusLevel: FocusLevel;
	todoId: string | null;
	todoTitle: string | null;
	startAt: string;
}

export async function listActiveSessions(userId: string): Promise<ActiveSessionView[]> {
	const rows = await db
		.select({
			id: activitySessions.id,
			activityId: activitySessions.activityId,
			activityName: activities.name,
			activityFocus: activities.focusLevel,
			categoryName: categories.name,
			categoryColor: categories.color,
			todoId: activitySessions.todoId,
			todoTitle: activityTodos.title,
			todoFocusOverride: activityTodos.focusLevelOverride,
			startAt: activitySessions.startAt
		})
		.from(activitySessions)
		.innerJoin(activities, eq(activitySessions.activityId, activities.id))
		.leftJoin(categories, eq(activities.categoryId, categories.id))
		.leftJoin(activityTodos, eq(activitySessions.todoId, activityTodos.id))
		.where(and(eq(activitySessions.userId, userId), isNull(activitySessions.endAt)))
		.orderBy(desc(activitySessions.startAt));

	return rows.map((r) => ({
		id: r.id,
		activityId: r.activityId,
		activityName: r.activityName,
		categoryName: r.categoryName,
		categoryColor: r.categoryColor ?? 'slate',
		focusLevel: r.todoFocusOverride ?? r.activityFocus,
		todoId: r.todoId,
		todoTitle: r.todoTitle ?? null,
		startAt: r.startAt.toISOString()
	}));
}

export async function startActivitySession(
	userId: string,
	activityId: string,
	opts?: {
		todoId?: string | null;
		newTodoTitle?: string | null;
		stopActivityIds?: string[];
	}
): Promise<
	| { ok: true; sessionId: string; todoId: string | null }
	| { ok: false; error: 'NOT_FOUND' | 'ALREADY_ACTIVE' }
> {
	return db.transaction(async (tx) => {
		const [activity] = await tx
			.select({ id: activities.id })
			.from(activities)
			.where(and(eq(activities.id, activityId), eq(activities.userId, userId)))
			.limit(1);

		if (!activity) return { ok: false, error: 'NOT_FOUND' };

		// Stop any conflicting sessions requested by user in soft-conflict resolution
		const toStop = (opts?.stopActivityIds ?? []).filter((id) => id !== activityId);
		if (toStop.length > 0) {
			const now = new Date();
			await tx
				.update(activitySessions)
				.set({ endAt: now })
				.where(
					and(
						eq(activitySessions.userId, userId),
						inArray(activitySessions.activityId, toStop),
						isNull(activitySessions.endAt)
					)
				);
		}

		const [existing] = await tx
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

		let resolvedTodoId: string | null = null;
		if (opts?.newTodoTitle && opts.newTodoTitle.trim().length > 0) {
			const [createdTodo] = await tx
				.insert(activityTodos)
				.values({
					userId,
					activityId,
					title: opts.newTodoTitle.trim(),
					status: 'IN_PROGRESS'
				})
				.returning({ id: activityTodos.id });
			resolvedTodoId = createdTodo.id;
		} else if (opts?.todoId) {
			const [ownedTodo] = await tx
				.select({ id: activityTodos.id })
				.from(activityTodos)
				.where(
					and(
						eq(activityTodos.id, opts.todoId),
						eq(activityTodos.activityId, activityId),
						eq(activityTodos.userId, userId)
					)
				)
				.limit(1);
			if (ownedTodo) {
				resolvedTodoId = ownedTodo.id;
				await tx
					.update(activityTodos)
					.set({ status: 'IN_PROGRESS' })
					.where(
						and(
							eq(activityTodos.id, ownedTodo.id),
							eq(activityTodos.userId, userId),
							eq(activityTodos.status, 'OPEN')
						)
					);
			}
		}

		const [created] = await tx
			.insert(activitySessions)
			.values({
				userId,
				activityId,
				todoId: resolvedTodoId,
				startAt: new Date(),
				endAt: null
			})
			.returning({ id: activitySessions.id });

		return { ok: true, sessionId: created.id, todoId: resolvedTodoId };
	});
}

export async function stopActivitySession(
	userId: string,
	activityId: string,
	opts?: {
		notes?: string | null;
		markTodoDone?: boolean;
		nextTodoTitle?: string | null;
		nextTodoPlannedDate?: string | null;
		nextTodoEstimatedMinutes?: number | null;
	}
): Promise<{ ok: true; sessionId: string } | { ok: false; error: 'NOT_ACTIVE' }> {
	return db.transaction(async (tx) => {
		const [active] = await tx
			.select({
				id: activitySessions.id,
				startAt: activitySessions.startAt,
				todoId: activitySessions.todoId
			})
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

		await tx
			.update(activitySessions)
			.set({
				endAt,
				...(opts?.notes !== undefined ? { notes: opts.notes?.trim() || null } : {})
			})
			.where(and(eq(activitySessions.id, active.id), eq(activitySessions.userId, userId)));

		if (active.todoId) {
			if (opts?.markTodoDone) {
				await tx
					.update(activityTodos)
					.set({ status: 'DONE', completedAt: now })
					.where(and(eq(activityTodos.id, active.todoId), eq(activityTodos.userId, userId)));
			} else {
				await tx
					.update(activityTodos)
					.set({ status: 'OPEN' })
					.where(
						and(
							eq(activityTodos.id, active.todoId),
							eq(activityTodos.userId, userId),
							eq(activityTodos.status, 'IN_PROGRESS')
						)
					);
			}
		}

		if (opts?.nextTodoTitle && opts.nextTodoTitle.trim().length > 0) {
			await tx.insert(activityTodos).values({
				userId,
				activityId,
				title: opts.nextTodoTitle.trim(),
				plannedDate: opts.nextTodoPlannedDate?.trim() || null,
				estimatedMinutes: opts.nextTodoEstimatedMinutes ?? null,
				status: 'OPEN'
			});
		}

		return { ok: true, sessionId: active.id };
	});
}

export async function addManualSession(
	userId: string,
	input: {
		activityId: string;
		startAt: Date;
		endAt: Date;
		todoId?: string | null;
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

	let safeTodoId: string | null = null;
	if (input.todoId) {
		const [ownedTodo] = await db
			.select({ id: activityTodos.id })
			.from(activityTodos)
			.where(
				and(
					eq(activityTodos.id, input.todoId),
					eq(activityTodos.activityId, input.activityId),
					eq(activityTodos.userId, userId)
				)
			)
			.limit(1);
		safeTodoId = ownedTodo ? ownedTodo.id : null;
	}

	const [created] = await db
		.insert(activitySessions)
		.values({
			userId,
			activityId: input.activityId,
			todoId: safeTodoId,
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
		todoId?: string | null;
		notes?: string | null;
	}
): Promise<{ ok: true } | { ok: false; error: 'NOT_FOUND' | 'INVALID_RANGE' }> {
	if (input.endAt.getTime() < input.startAt.getTime()) {
		return { ok: false, error: 'INVALID_RANGE' };
	}

	const [existing] = await db
		.select({ id: activitySessions.id, activityId: activitySessions.activityId })
		.from(activitySessions)
		.where(and(eq(activitySessions.id, sessionId), eq(activitySessions.userId, userId)))
		.limit(1);

	if (!existing) return { ok: false, error: 'NOT_FOUND' };

	let safeTodoId: string | null | undefined = undefined;
	if (input.todoId !== undefined) {
		if (!input.todoId) {
			safeTodoId = null;
		} else {
			const [ownedTodo] = await db
				.select({ id: activityTodos.id })
				.from(activityTodos)
				.where(
					and(
						eq(activityTodos.id, input.todoId),
						eq(activityTodos.activityId, existing.activityId),
						eq(activityTodos.userId, userId)
					)
				)
				.limit(1);
			safeTodoId = ownedTodo ? ownedTodo.id : null;
		}
	}

	await db
		.update(activitySessions)
		.set({
			startAt: input.startAt,
			endAt: input.endAt,
			...(safeTodoId !== undefined ? { todoId: safeTodoId } : {}),
			notes: input.notes?.trim() || null
		})
		.where(and(eq(activitySessions.id, sessionId), eq(activitySessions.userId, userId)));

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
