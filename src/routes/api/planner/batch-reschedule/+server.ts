import { json } from '@sveltejs/kit';
import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import type { RequestHandler } from './$types';
import { db } from '#lib/server/db/index.js';
import { activityTodos, dailyPlanItems, routines } from '#lib/server/db/schema.js';

const timeSchema = z
	.string()
	.regex(/^([01]\d|2[0-3]):[0-5]\d$/)
	.nullable();

const schema = z.object({
	updates: z
		.array(
			z.object({
				kind: z.enum(['TODO', 'PLAN', 'ROUTINE']),
				id: z.string().uuid(),
				time: timeSchema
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
		return json({ error: 'Invalid batch reschedule payload' }, { status: 400 });
	}

	const userId = locals.user.id;
	await db.transaction(async (tx) => {
		for (const entry of parsed.data.updates) {
			if (entry.kind === 'TODO') {
				await tx
					.update(activityTodos)
					.set({ preferredTime: entry.time })
					.where(and(eq(activityTodos.id, entry.id), eq(activityTodos.userId, userId)));
			} else if (entry.kind === 'PLAN') {
				await tx
					.update(dailyPlanItems)
					.set({ startTime: entry.time })
					.where(and(eq(dailyPlanItems.id, entry.id), eq(dailyPlanItems.userId, userId)));
			} else {
				await tx
					.update(routines)
					.set({ preferredTime: entry.time })
					.where(and(eq(routines.id, entry.id), eq(routines.userId, userId)));
			}
		}
	});

	return json({ ok: true, updatedCount: parsed.data.updates.length });
};
