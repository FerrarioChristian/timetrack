import { error, fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { activitySchema, manualSessionFormSchema } from '#lib/schemas/activity.js';
import {
	deleteActivity,
	getActivityDetails,
	updateActivity
} from '#lib/server/services/activity.service.js';
import { listCategoriesWithCounts } from '#lib/server/services/category.service.js';
import {
	addManualSession,
	deleteSession,
	startActivitySession,
	stopActivitySession,
	updateSession
} from '#lib/server/services/session.service.js';

export const load: PageServerLoad = async ({ locals, params }) => {
	const user = locals.user!;
	const [activity, categories] = await Promise.all([
		getActivityDetails(user.id, params.id, user.timezone),
		listCategoriesWithCounts(user.id)
	]);

	if (!activity) {
		throw error(404, 'Activity not found');
	}

	return { activity, categories };
};

export const actions: Actions = {
	start: async ({ locals, params }) => {
		const res = await startActivitySession(locals.user!.id, params.id);
		if (!res.ok) return fail(400, { error: res.error });
		return { ok: true };
	},

	stop: async ({ locals, params }) => {
		const res = await stopActivitySession(locals.user!.id, params.id);
		if (!res.ok) return fail(400, { error: res.error });
		return { ok: true };
	},

	update: async ({ locals, params, request }) => {
		const fd = await request.formData();
		const parsed = activitySchema.safeParse({
			name: fd.get('name'),
			description: fd.get('description') || null,
			categoryId: fd.get('categoryId') || null,
			newCategoryName: fd.get('newCategoryName') || null
		});
		if (!parsed.success) {
			return fail(400, { error: parsed.error.issues[0]?.message ?? 'Invalid input' });
		}
		const res = await updateActivity(locals.user!.id, params.id, parsed.data);
		if (!res.ok) return fail(404, { error: 'Activity not found' });
		return { ok: true };
	},

	delete: async ({ locals, params }) => {
		const res = await deleteActivity(locals.user!.id, params.id);
		if (!res.ok) return fail(404, { error: 'Activity not found' });
		throw redirect(303, '/activities');
	},

	addSession: async ({ locals, params, request }) => {
		const fd = await request.formData();
		const parsed = manualSessionFormSchema.safeParse({
			startAt: fd.get('startAt'),
			endAt: fd.get('endAt'),
			notes: fd.get('notes') || null
		});
		if (!parsed.success) {
			return fail(400, { error: parsed.error.issues[0]?.message ?? 'Invalid range' });
		}
		const res = await addManualSession(locals.user!.id, {
			activityId: params.id,
			startAt: new Date(parsed.data.startAt),
			endAt: new Date(parsed.data.endAt),
			notes: parsed.data.notes
		});
		if (!res.ok) return fail(400, { error: res.error });
		return { ok: true };
	},

	editSession: async ({ locals, request }) => {
		const fd = await request.formData();
		const sessionId = String(fd.get('sessionId') ?? '');
		const parsed = manualSessionFormSchema.safeParse({
			startAt: fd.get('startAt'),
			endAt: fd.get('endAt'),
			notes: fd.get('notes') || null
		});
		if (!parsed.success) {
			return fail(400, { error: parsed.error.issues[0]?.message ?? 'Invalid range' });
		}
		const res = await updateSession(locals.user!.id, sessionId, {
			startAt: new Date(parsed.data.startAt),
			endAt: new Date(parsed.data.endAt),
			notes: parsed.data.notes
		});
		if (!res.ok) return fail(400, { error: res.error });
		return { ok: true };
	},

	deleteSession: async ({ locals, request }) => {
		const fd = await request.formData();
		const sessionId = String(fd.get('sessionId') ?? '');
		const res = await deleteSession(locals.user!.id, sessionId);
		if (!res.ok) return fail(404, { error: 'Session not found' });
		return { ok: true };
	}
};
