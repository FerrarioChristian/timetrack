import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { sleepLogSchema } from '#lib/schemas/sleep.js';
import { upsertSleepLog } from '#lib/server/services/sleep.service.js';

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

	const parsed = sleepLogSchema.safeParse(body);
	if (!parsed.success) {
		return json({ error: parsed.error.issues[0]?.message ?? 'Invalid sleep log' }, { status: 400 });
	}

	const res = await upsertSleepLog(locals.user.id, locals.user.timezone, parsed.data);
	return json({ ok: true, id: res.id });
};
