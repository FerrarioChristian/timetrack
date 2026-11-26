import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { toggleTodoStatus } from '#lib/server/services/todo.service.js';

export const POST: RequestHandler = async ({ locals, params }) => {
	if (!locals.user) {
		return json({ error: 'Unauthorized' }, { status: 401 });
	}

	const res = await toggleTodoStatus(locals.user.id, params.id);
	if (!res.ok) {
		return json({ error: 'Todo not found' }, { status: 404 });
	}

	return json({ ok: true, status: res.status });
};
