import { fail } from '@sveltejs/kit';
import { and, asc, eq, isNull } from 'drizzle-orm';
import type { Actions, PageServerLoad } from './$types';
import { db } from '#lib/server/db/index.js';
import { activities } from '#lib/server/db/schema.js';
import { routineSchema } from '#lib/schemas/routine.js';
import {
	completeRoutine,
	createRoutine,
	deleteRoutine,
	getRoutinesPageData,
	undoLastRoutineCompletion,
	updateRoutine
} from '#lib/server/services/routine.service.js';

function parseJsonArray<T>(raw: FormDataEntryValue | null, fallback: T[]): T[] {
	if (!raw || typeof raw !== 'string') return fallback;
	try {
		const parsed = JSON.parse(raw);
		return Array.isArray(parsed) ? (parsed as T[]) : fallback;
	} catch {
		return fallback;
	}
}

export const load: PageServerLoad = async ({ locals, url }) => {
	const user = locals.user!;
	const [pageData, userActivities] = await Promise.all([
		getRoutinesPageData(user.id, user.timezone),
		db
			.select({ id: activities.id, name: activities.name })
			.from(activities)
			.where(and(eq(activities.userId, user.id), isNull(activities.archivedAt)))
			.orderBy(asc(activities.name))
	]);

	const tabParam = url.searchParams.get('tab');
	const initialTab =
		tabParam === 'all' || tabParam === 'stats' || tabParam === 'today' ? tabParam : 'today';

	return {
		...pageData,
		activities: userActivities,
		initialTab
	};
};

export const actions: Actions = {
	create: async ({ locals, request }) => {
		const fd = await request.formData();
		const parsed = routineSchema.safeParse({
			name: fd.get('name'),
			description: fd.get('description') || null,
			sessionGroup: fd.get('sessionGroup'),
			estimatedMinutes: fd.get('estimatedMinutes'),
			recurrenceType: fd.get('recurrenceType') || 'DAYS_INTERVAL',
			frequencyDays: fd.get('frequencyDays') || null,
			targetDaysOfWeek: parseJsonArray<number>(fd.get('targetDaysOfWeek'), []),
			activityId: fd.get('activityId') || null,
			checklistItems: parseJsonArray<string>(fd.get('checklistItems'), [])
		});

		if (!parsed.success) {
			return fail(400, { error: parsed.error.issues[0]?.message ?? 'Invalid input' });
		}

		await createRoutine(locals.user!.id, parsed.data);
		return { ok: true };
	},

	update: async ({ locals, request }) => {
		const fd = await request.formData();
		const id = String(fd.get('id') ?? '');
		const parsed = routineSchema.safeParse({
			name: fd.get('name'),
			description: fd.get('description') || null,
			sessionGroup: fd.get('sessionGroup'),
			estimatedMinutes: fd.get('estimatedMinutes'),
			recurrenceType: fd.get('recurrenceType') || 'DAYS_INTERVAL',
			frequencyDays: fd.get('frequencyDays') || null,
			targetDaysOfWeek: parseJsonArray<number>(fd.get('targetDaysOfWeek'), []),
			activityId: fd.get('activityId') || null,
			checklistItems: parseJsonArray<string>(fd.get('checklistItems'), [])
		});

		if (!parsed.success) {
			return fail(400, { error: parsed.error.issues[0]?.message ?? 'Invalid input' });
		}

		const res = await updateRoutine(locals.user!.id, id, parsed.data);
		if (!res.ok) return fail(404, { error: 'Routine not found' });
		return { ok: true };
	},

	delete: async ({ locals, request }) => {
		const fd = await request.formData();
		const id = String(fd.get('id') ?? '');
		const res = await deleteRoutine(locals.user!.id, id);
		if (!res.ok) return fail(404, { error: 'Routine not found' });
		return { ok: true };
	},

	complete: async ({ locals, request }) => {
		const fd = await request.formData();
		const id = String(fd.get('id') ?? '');
		const rawSec = fd.get('actualDurationSeconds');
		const actualDurationSeconds = rawSec ? Number(rawSec) : null;
		const res = await completeRoutine(locals.user!.id, locals.user!.timezone, {
			routineId: id,
			actualDurationSeconds:
				actualDurationSeconds && Number.isFinite(actualDurationSeconds)
					? actualDurationSeconds
					: null
		});
		if (!res.ok) return fail(404, { error: 'Routine not found' });
		return { ok: true };
	},

	undo: async ({ locals, request }) => {
		const fd = await request.formData();
		const id = String(fd.get('id') ?? '');
		const res = await undoLastRoutineCompletion(locals.user!.id, id);
		if (!res.ok) return fail(400, { error: res.error });
		return { ok: true };
	}
};
