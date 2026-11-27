import type { PageServerLoad } from './$types';
import { getStatisticsPageData, type StatsPeriod } from '#lib/server/services/analytics.service.js';

export const load: PageServerLoad = async ({ locals, url }) => {
	const rawPeriod = url.searchParams.get('period');
	const from = url.searchParams.get('from');
	const to = url.searchParams.get('to');

	let period: StatsPeriod = 'week';
	if (rawPeriod === 'custom' && from && to) {
		period = 'custom';
	} else if (rawPeriod === 'today' || rawPeriod === 'month' || rawPeriod === 'week') {
		period = rawPeriod;
	}

	const stats = await getStatisticsPageData(locals.user!, period, { from, to });
	return { stats };
};
