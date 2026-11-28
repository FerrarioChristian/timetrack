import { redirect } from '@sveltejs/kit';
import { and, eq, isNull } from 'drizzle-orm';
import type { LayoutServerLoad } from './$types';
import { SIDEBAR_COOKIE_NAME } from '#lib/components/ui/sidebar/constants.js';
import { listActiveSessions } from '#lib/server/services/session.service.js';
import { listActiveRoutineTimers } from '#lib/server/services/routine-timer.service.js';
import { db } from '#lib/server/db/index.js';
import { routines } from '#lib/server/db/schema.js';
import { evaluateRoutine } from '#lib/server/domain/recurrence.js';
import { toLocalDateString } from '#lib/utils/date.js';

export const load: LayoutServerLoad = async ({ locals, cookies }) => {
	if (!locals.user) {
		throw redirect(303, '/login');
	}

	const sidebarCookie = cookies.get(SIDEBAR_COOKIE_NAME);
	const sidebarOpen = sidebarCookie === undefined ? true : sidebarCookie === 'true';

	const [activeSessions, activeRoutineTimers, userRoutines] = await Promise.all([
		listActiveSessions(locals.user.id),
		listActiveRoutineTimers(locals.user.id),
		db
			.select({
				recurrenceType: routines.recurrenceType,
				frequencyDays: routines.frequencyDays,
				targetDaysOfWeek: routines.targetDaysOfWeek,
				lastCompletedDate: routines.lastCompletedDate,
				postponedUntil: routines.postponedUntil,
				skippedUntil: routines.skippedUntil,
				pulledToDate: routines.pulledToDate
			})
			.from(routines)
			.where(and(eq(routines.userId, locals.user.id), isNull(routines.archivedAt)))
	]);

	const todayStr = toLocalDateString(new Date(), locals.user.timezone);
	const dueRoutinesCount = userRoutines.filter(
		(r) => evaluateRoutine(r, todayStr).isDueOrOverdue
	).length;

	return {
		user: locals.user,
		sidebarOpen,
		activeSessions,
		activeRoutineTimers,
		dueRoutinesCount
	};
};
