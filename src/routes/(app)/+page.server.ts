import { fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { getDashboardOverview } from '#lib/server/services/stats.service.js';
import {
	startActivitySession,
	stopActivitySession
} from '#lib/server/services/session.service.js';

export const load: PageServerLoad = async ({ locals }) => {
	const overview = await getDashboardOverview(locals.user!);
	return { overview };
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
	}
};
