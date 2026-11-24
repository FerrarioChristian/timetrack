import { redirect } from '@sveltejs/kit';
import type { Actions } from './$types';
import { deleteSessionCookie, invalidateSession } from '#lib/server/auth/session.js';

export const actions: Actions = {
	default: async ({ locals, cookies }) => {
		if (locals.sessionId) {
			await invalidateSession(locals.sessionId);
		}
		deleteSessionCookie(cookies);
		throw redirect(303, '/login?loggedOut=1');
	}
};
