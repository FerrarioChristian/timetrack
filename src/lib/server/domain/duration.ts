import { addDays, toLocalDateString, zonedDateTimeToUtc } from '#lib/utils/date.js';

export interface TimeInterval {
	startAt: Date;
	endAt: Date | null;
}

export interface DailyDurationSlice {
	date: string;
	seconds: number;
}

/**
 * Computes the overlap in seconds between a session (using `now` if still active)
 * and the half-open range `[rangeStart, rangeEnd)`.
 */
export function clipSessionSecondsToRange(
	session: TimeInterval,
	rangeStart: Date,
	rangeEnd: Date,
	now: Date = new Date()
): number {
	const effectiveEnd = session.endAt ?? now;
	const startMs = Math.max(session.startAt.getTime(), rangeStart.getTime());
	const endMs = Math.min(effectiveEnd.getTime(), rangeEnd.getTime());
	if (endMs <= startMs) return 0;
	return Math.floor((endMs - startMs) / 1000);
}

/**
 * Splits a session across local midnight boundaries in the user's timezone.
 */
export function splitSessionByDay(
	session: TimeInterval,
	timeZone: string = 'Europe/Rome',
	now: Date = new Date()
): DailyDurationSlice[] {
	const effectiveEnd = session.endAt ?? now;
	if (effectiveEnd.getTime() <= session.startAt.getTime()) {
		return [];
	}

	const slices: DailyDurationSlice[] = [];
	let currentDateStr = toLocalDateString(session.startAt, timeZone);
	const endDateStr = toLocalDateString(effectiveEnd, timeZone);

	// Guard against pathological multi-year intervals (cap at 366 days)
	let safety = 0;
	while (currentDateStr <= endDateStr && safety < 366) {
		const dayStartUtc = zonedDateTimeToUtc(currentDateStr, 0, 0, 0, timeZone);
		const nextDateStr = addDays(currentDateStr, 1);
		const nextDayStartUtc = zonedDateTimeToUtc(nextDateStr, 0, 0, 0, timeZone);

		const seconds = clipSessionSecondsToRange(
			{ startAt: session.startAt, endAt: effectiveEnd },
			dayStartUtc,
			nextDayStartUtc,
			effectiveEnd
		);

		if (seconds > 0) {
			slices.push({ date: currentDateStr, seconds });
		}

		currentDateStr = nextDateStr;
		safety++;
	}

	return slices;
}
