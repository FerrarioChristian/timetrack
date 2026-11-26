import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { clearRoutineScheduleOverride } from '#lib/server/services/routine.service.js';

export const POST: RequestHandler = async ({ locals, params }) => {
	if (!locals.user) {
		return json({ error: 'Unauthorized' }, { status: 401 });
	}

	const res = await clearRoutineScheduleOverride(locals.user.id, params.id);
	if (!res.ok) {
		return json({ error: 'Routine not found' }, { status: 404 });
	}

	return json({ ok: true });
};
