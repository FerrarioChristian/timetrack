import { json } from '@sveltejs/kit';
import { z } from 'zod';
import type { RequestHandler } from './$types';
import { rescheduleTodo } from '#lib/server/services/todo.service.js';

const schema = z.object({
	plannedDate: z
		.string()
		.regex(/^\d{4}-\d{2}-\d{2}$/)
		.nullable()
});

export const POST: RequestHandler = async ({ locals, params, request }) => {
	if (!locals.user) {
		return json({ error: 'Unauthorized' }, { status: 401 });
	}

	let body: unknown;
	try {
		body = await request.json();
	} catch {
		return json({ error: 'Invalid JSON' }, { status: 400 });
	}

	const parsed = schema.safeParse(body);
	if (!parsed.success) {
		return json({ error: 'Invalid date' }, { status: 400 });
	}

	const res = await rescheduleTodo(locals.user.id, params.id, parsed.data.plannedDate);
	if (!res.ok) {
		return json({ error: 'Todo not found' }, { status: 404 });
	}

	return json({ ok: true });
};
