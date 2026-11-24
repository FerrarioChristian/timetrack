import { addDays, endOfIsoWeek, startOfIsoWeek } from '#lib/utils/date.js';

export interface HeatmapCompletionInput {
	routineId: string;
	completedDate: string;
}

export interface HeatmapCell {
	date: string;
	count: number;
	level: 0 | 1 | 2 | 3 | 4;
	isFuture: boolean;
}

export interface HeatmapStats {
	currentStreak: number;
	longestStreak: number;
	totalCompletions: number;
	activeDays: number;
}

export interface HeatmapResult {
	startDate: string;
	endDate: string;
	weeks: HeatmapCell[][];
	countsByDate: Record<string, number>;
	stats: HeatmapStats;
}

export function computeIntensityLevel(count: number): 0 | 1 | 2 | 3 | 4 {
	if (count <= 0) return 0;
	if (count === 1) return 1;
	if (count === 2) return 2;
	if (count === 3) return 3;
	return 4;
}

/**
 * Computes GitHub-style consistency heatmap data and streaks.
 * Works both globally (`routineId = null`) and filtered for a single routine,
 * recalculating streaks accurately in both modes without truncating the current week.
 */
export function buildConsistencyHeatmap(params: {
	completions: HeatmapCompletionInput[];
	todayStr: string;
	weeks?: number;
	routineId?: string | null;
}): HeatmapResult {
	const { completions, todayStr, weeks = 26, routineId = null } = params;

	const currentWeekMonday = startOfIsoWeek(todayStr);
	const startDate = addDays(currentWeekMonday, -(weeks - 1) * 7);
	const endDate = endOfIsoWeek(todayStr);

	const countsByDate: Record<string, number> = {};
	let totalCompletions = 0;

	for (const comp of completions) {
		if (routineId && comp.routineId !== routineId) continue;
		if (comp.completedDate < startDate || comp.completedDate > todayStr) continue;
		countsByDate[comp.completedDate] = (countsByDate[comp.completedDate] ?? 0) + 1;
		totalCompletions++;
	}

	const activeDays = Object.keys(countsByDate).length;

	// Current streak (allows today to still be uncompleted without breaking yesterday's active streak)
	let currentStreak = 0;
	let streakCursor = (countsByDate[todayStr] ?? 0) > 0 ? todayStr : addDays(todayStr, -1);
	while (streakCursor >= startDate && (countsByDate[streakCursor] ?? 0) > 0) {
		currentStreak++;
		streakCursor = addDays(streakCursor, -1);
	}

	// Longest streak across [startDate, todayStr]
	let longestStreak = 0;
	let running = 0;
	let scan = startDate;
	while (scan <= todayStr) {
		if ((countsByDate[scan] ?? 0) > 0) {
			running++;
			if (running > longestStreak) longestStreak = running;
		} else {
			running = 0;
		}
		scan = addDays(scan, 1);
	}

	// Build week columns (each column = 7 cells Mon..Sun)
	const weekColumns: HeatmapCell[][] = [];
	let colStart = startDate;
	while (colStart <= endDate) {
		const col: HeatmapCell[] = [];
		for (let i = 0; i < 7; i++) {
			const date = addDays(colStart, i);
			const isFuture = date > todayStr;
			const count = isFuture ? 0 : (countsByDate[date] ?? 0);
			col.push({
				date,
				count,
				level: isFuture ? 0 : computeIntensityLevel(count),
				isFuture
			});
		}
		weekColumns.push(col);
		colStart = addDays(colStart, 7);
	}

	return {
		startDate,
		endDate,
		weeks: weekColumns,
		countsByDate,
		stats: {
			currentStreak,
			longestStreak,
			totalCompletions,
			activeDays
		}
	};
}
