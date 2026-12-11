import { json } from '@sveltejs/kit';
import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import type { RequestHandler } from './$types';
import { db } from '#lib/server/db/index.js';
import { activityTodos, dailyPlanItems, routines } from '#lib/server/db/schema.js';

const schema = z.object({
	kind: z.enum(['TODO', 'PLAN', 'ROUTINE']),
	id: z.string().uuid(),
	allowOverlap: z.boolean()
});

export const POST: RequestHandler = async ({ locals, request }) => {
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
		return json({ error: 'Invalid allow-overlap payload' }, { status: 400 });
	}

	const userId = locals.user.id;
	const { kind, id, allowOverlap } = parsed.data;

	if (kind === 'TODO') {
		await db
			.update(activityTodos)
			.set({ allowOverlap })
			.where(and(eq(activityTodos.id, id), eq(activityTodos.userId, userId)));
	} else if (kind === 'PLAN') {
		await db
			.update(dailyPlanItems)
			.set({ allowOverlap })
			.where(and(eq(dailyPlanItems.id, id), eq(dailyPlanItems.userId, userId)));
	} else {
		await db
			.update(routines)
			.set({ allowOverlap })
			.where(and(eq(routines.id, id), eq(routines.userId, userId)));
	}

	return json({ ok: true });
};
