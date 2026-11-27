import { json } from '@sveltejs/kit';
import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import type { RequestHandler } from './$types';
import { db } from '#lib/server/db/index.js';
import { activityTodos, dailyPlanItems } from '#lib/server/db/schema.js';

const schema = z.object({
	items: z
		.array(
			z.object({
				kind: z.enum(['TODO', 'PLAN']),
				id: z.string().uuid()
			})
		)
		.min(1)
		.max(200)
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
		return json({ error: 'Invalid reorder payload' }, { status: 400 });
	}

	const userId = locals.user.id;
	await db.transaction(async (tx) => {
		for (let idx = 0; idx < parsed.data.items.length; idx++) {
			const entry = parsed.data.items[idx];
			if (entry.kind === 'TODO') {
				await tx
					.update(activityTodos)
					.set({ sortOrder: idx })
					.where(and(eq(activityTodos.id, entry.id), eq(activityTodos.userId, userId)));
			} else {
				await tx
					.update(dailyPlanItems)
					.set({ sortOrder: idx })
					.where(and(eq(dailyPlanItems.id, entry.id), eq(dailyPlanItems.userId, userId)));
			}
		}
	});

	return json({ ok: true });
};
