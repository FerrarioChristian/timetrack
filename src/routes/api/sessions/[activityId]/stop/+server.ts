import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { stopActivitySession } from '#lib/server/services/session.service.js';

export const POST: RequestHandler = async ({ locals, params }) => {
	if (!locals.user) {
		return json({ error: 'Unauthorized' }, { status: 401 });
	}

	const result = await stopActivitySession(locals.user.id, params.activityId);
	if (!result.ok) {
		return json({ error: result.error }, { status: 404 });
	}

	return json({ ok: true, sessionId: result.sessionId });
};
