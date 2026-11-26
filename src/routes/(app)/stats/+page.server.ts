import type { PageServerLoad } from './$types';
import { getStatisticsPageData, type StatsPeriod } from '#lib/server/services/analytics.service.js';

export const load: PageServerLoad = async ({ locals, url }) => {
	const rawPeriod = url.searchParams.get('period');
	const period: StatsPeriod =
		rawPeriod === 'today' || rawPeriod === 'month' || rawPeriod === 'week' ? rawPeriod : 'week';

	const stats = await getStatisticsPageData(locals.user!, period);
	return { stats };
};
