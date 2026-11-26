import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { scheduleSettingsSchema } from '#lib/schemas/sleep.js';
import { updateUserSchedule } from '#lib/server/services/sleep.service.js';

export const PATCH: RequestHandler = async ({ locals, request }) => {
	if (!locals.user) {
		return json({ error: 'Unauthorized' }, { status: 401 });
	}

	let body: unknown;
	try {
		body = await request.json();
	} catch {
		return json({ error: 'Invalid JSON body' }, { status: 400 });
	}

	const parsed = scheduleSettingsSchema.safeParse(body);
	if (!parsed.success) {
		return json({ error: parsed.error.issues[0]?.message ?? 'Invalid schedule' }, { status: 400 });
	}

	await updateUserSchedule(locals.user.id, parsed.data);
	return json({ ok: true });
};
