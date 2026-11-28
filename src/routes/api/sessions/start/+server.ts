import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { startSessionApiSchema } from '#lib/schemas/todo.js';
import {
	startActivitySession,
	startPlanItemSession
} from '#lib/server/services/session.service.js';

export const POST: RequestHandler = async ({ locals, request }) => {
	if (!locals.user) {
		return json({ error: 'Unauthorized' }, { status: 401 });
	}

	let body: unknown;
	try {
		body = await request.json();
	} catch {
		return json({ error: 'Invalid JSON body' }, { status: 400 });
	}

	const parsed = startSessionApiSchema.safeParse(body);
	if (!parsed.success) {
		return json({ error: parsed.error.issues[0]?.message ?? 'Invalid input' }, { status: 400 });
	}

	const result = parsed.data.activityId
		? await startActivitySession(locals.user.id, parsed.data.activityId, {
				todoId: parsed.data.todoId ?? null,
				newTodoTitle: parsed.data.newTodoTitle ?? null,
				stopActivityIds: parsed.data.stopActivityIds,
				pomodoroMinutes: parsed.data.pomodoroMinutes ?? null
			})
		: await startPlanItemSession(locals.user.id, parsed.data.planItemId!, {
				stopActivityIds: parsed.data.stopActivityIds,
				pomodoroMinutes: parsed.data.pomodoroMinutes ?? null
			});

	if (!result.ok) {
		return json({ error: result.error }, { status: result.error === 'NOT_FOUND' ? 404 : 409 });
	}

	return json({ ok: true, sessionId: result.sessionId, todoId: result.todoId });
};
