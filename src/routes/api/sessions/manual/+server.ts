import { json } from '@sveltejs/kit';
import { z } from 'zod';
import type { RequestHandler } from './$types';
import { addManualSession } from '#lib/server/services/session.service.js';

const manualSessionSchema = z.object({
	activityId: z.string().uuid(),
	startAt: z.string().datetime(),
	endAt: z.string().datetime(),
	notes: z.string().max(500).optional().nullable()
});

export const POST: RequestHandler = async ({ locals, request }) => {
	if (!locals.user) {
		return json({ error: 'Unauthorized' }, { status: 401 });
	}

	const body = await request.json().catch(() => null);
	const parsed = manualSessionSchema.safeParse(body);
	if (!parsed.success) {
		return json({ error: 'Invalid session payload' }, { status: 400 });
	}

	const result = await addManualSession(locals.user.id, {
		activityId: parsed.data.activityId,
		startAt: new Date(parsed.data.startAt),
		endAt: new Date(parsed.data.endAt),
		notes: parsed.data.notes
	});

	if (!result.ok) {
		return json({ error: result.error }, { status: result.error === 'NOT_FOUND' ? 404 : 400 });
	}

	return json({ ok: true, sessionId: result.sessionId }, { status: 201 });
};
