import { fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { activitySchema } from '#lib/schemas/activity.js';
import {
	createActivity,
	deleteActivity,
	listActivitiesWithSummary,
	setActivityArchived,
	updateActivity
} from '#lib/server/services/activity.service.js';
import { listCategoriesWithCounts } from '#lib/server/services/category.service.js';
import { startActivitySession, stopActivitySession } from '#lib/server/services/session.service.js';

export const load: PageServerLoad = async ({ locals }) => {
	const user = locals.user!;
	const [activities, categories] = await Promise.all([
		listActivitiesWithSummary(user.id, user.timezone),
		listCategoriesWithCounts(user.id)
	]);

	return { activities, categories };
};

export const actions: Actions = {
	create: async ({ locals, request }) => {
		const fd = await request.formData();
		const parsed = activitySchema.safeParse({
			name: fd.get('name'),
			description: fd.get('description') || null,
			categoryId: fd.get('categoryId') || null,
			newCategoryName: fd.get('newCategoryName') || null,
			focusLevel: fd.get('focusLevel') || 'HIGH',
			defaultEstimatedMinutes: fd.get('defaultEstimatedMinutes') || null
		});
		if (!parsed.success) {
			return fail(400, { error: parsed.error.issues[0]?.message ?? 'Invalid input' });
		}
		await createActivity(locals.user!.id, parsed.data);
		return { ok: true };
	},

	update: async ({ locals, request }) => {
		const fd = await request.formData();
		const id = String(fd.get('id') ?? '');
		if (!id) return fail(400, { error: 'Missing ID' });

		const parsed = activitySchema.safeParse({
			name: fd.get('name'),
			description: fd.get('description') || null,
			categoryId: fd.get('categoryId') || null,
			newCategoryName: fd.get('newCategoryName') || null,
			focusLevel: fd.get('focusLevel') || 'HIGH',
			defaultEstimatedMinutes: fd.get('defaultEstimatedMinutes') || null
		});
		if (!parsed.success) {
			return fail(400, { error: parsed.error.issues[0]?.message ?? 'Invalid input' });
		}
		const res = await updateActivity(locals.user!.id, id, parsed.data);
		if (!res.ok) return fail(404, { error: 'Activity not found' });
		return { ok: true };
	},

	archive: async ({ locals, request }) => {
		const fd = await request.formData();
		const id = String(fd.get('id') ?? '');
		const res = await setActivityArchived(locals.user!.id, id, true);
		if (!res.ok) return fail(404, { error: 'Activity not found' });
		return { ok: true };
	},

	restore: async ({ locals, request }) => {
		const fd = await request.formData();
		const id = String(fd.get('id') ?? '');
		const res = await setActivityArchived(locals.user!.id, id, false);
		if (!res.ok) return fail(404, { error: 'Activity not found' });
		return { ok: true };
	},

	delete: async ({ locals, request }) => {
		const fd = await request.formData();
		const id = String(fd.get('id') ?? '');
		const res = await deleteActivity(locals.user!.id, id);
		if (!res.ok) return fail(404, { error: 'Activity not found' });
		return { ok: true };
	},

	start: async ({ locals, request }) => {
		const fd = await request.formData();
		const activityId = String(fd.get('activityId') ?? '');
		const res = await startActivitySession(locals.user!.id, activityId);
		if (!res.ok) return fail(400, { error: res.error });
		return { ok: true };
	},

	stop: async ({ locals, request }) => {
		const fd = await request.formData();
		const activityId = String(fd.get('activityId') ?? '');
		const res = await stopActivitySession(locals.user!.id, activityId);
		if (!res.ok) return fail(400, { error: res.error });
		return { ok: true };
	}
};
