import { fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { getTodayCommandCenter } from '#lib/server/services/today.service.js';
import { startActivitySession, stopActivitySession } from '#lib/server/services/session.service.js';
import {
	completeRoutine,
	postponeRoutine,
	pullRoutineToToday,
	skipRoutineOccurrence
} from '#lib/server/services/routine.service.js';
import { postponeTodo, toggleTodoStatus } from '#lib/server/services/todo.service.js';
import { togglePlanItem } from '#lib/server/services/calendar.service.js';
import { addDays, toLocalDateString } from '#lib/utils/date.js';

export const load: PageServerLoad = async ({ locals }) => {
	const today = await getTodayCommandCenter(locals.user!);
	return { today };
};

export const actions: Actions = {
	startSession: async ({ locals, request }) => {
		const fd = await request.formData();
		const activityId = String(fd.get('activityId') ?? '');
		const res = await startActivitySession(locals.user!.id, activityId);
		if (!res.ok) return fail(400, { error: res.error });
		return { ok: true };
	},

	stopSession: async ({ locals, request }) => {
		const fd = await request.formData();
		const activityId = String(fd.get('activityId') ?? '');
		const res = await stopActivitySession(locals.user!.id, activityId);
		if (!res.ok) return fail(400, { error: res.error });
		return { ok: true };
	},

	complete: async ({ locals, request }) => {
		const fd = await request.formData();
		const id = String(fd.get('id') ?? '');
		const rawDur = fd.get('actualDurationSeconds');
		const actualDurationSeconds = rawDur ? Number(rawDur) : null;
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

	postpone: async ({ locals, request }) => {
		const fd = await request.formData();
		const id = String(fd.get('id') ?? '');
		const todayStr = toLocalDateString(new Date(), locals.user!.timezone);
		const untilDate = addDays(todayStr, 1);
		const res = await postponeRoutine(locals.user!.id, id, untilDate);
		if (!res.ok) return fail(404, { error: 'Routine not found' });
		return { ok: true };
	},

	skip: async ({ locals, request }) => {
		const fd = await request.formData();
		const id = String(fd.get('id') ?? '');
		const res = await skipRoutineOccurrence(locals.user!.id, id, locals.user!.timezone);
		if (!res.ok) return fail(404, { error: 'Routine not found' });
		return { ok: true };
	},

	pullToToday: async ({ locals, request }) => {
		const fd = await request.formData();
		const id = String(fd.get('id') ?? '');
		const res = await pullRoutineToToday(locals.user!.id, id, locals.user!.timezone);
		if (!res.ok) return fail(404, { error: 'Routine not found' });
		return { ok: true };
	},

	toggleTodo: async ({ locals, request }) => {
		const fd = await request.formData();
		const todoId = String(fd.get('todoId') ?? '');
		const res = await toggleTodoStatus(locals.user!.id, todoId);
		if (!res.ok) return fail(404, { error: 'Todo not found' });
		return { ok: true };
	},

	postponeTodo: async ({ locals, request }) => {
		const fd = await request.formData();
		const todoId = String(fd.get('todoId') ?? '');
		const todayStr = toLocalDateString(new Date(), locals.user!.timezone);
		const res = await postponeTodo(locals.user!.id, todoId, addDays(todayStr, 1));
		if (!res.ok) return fail(404, { error: 'Todo not found' });
		return { ok: true };
	},

	togglePlanItem: async ({ locals, request }) => {
		const fd = await request.formData();
		const id = String(fd.get('id') ?? '');
		const res = await togglePlanItem(locals.user!.id, id);
		if (!res.ok) return fail(404, { error: 'Plan item not found' });
		return { ok: true };
	}
};
