import { describe, expect, test } from 'bun:test';
import {
	computeNextDueDate,
	describeRecurrence,
	evaluateRoutine
} from '../../src/lib/server/domain/recurrence.js';

describe('Routine recurrence engine', () => {
	const today = '2026-11-25'; // Wednesday (ISO weekday 3)

	test('DAYS_INTERVAL: never completed is due today', () => {
		const res = evaluateRoutine(
			{
				recurrenceType: 'DAYS_INTERVAL',
				frequencyDays: 5,
				targetDaysOfWeek: null,
				lastCompletedDate: null
			},
			today
		);
		expect(res.status).toBe('DUE_TODAY');
		expect(res.nextDueDate).toBe(today);
		expect(res.isDueOrOverdue).toBe(true);
		expect(res.onTimeIfCompletedToday).toBe(true);
	});

	test('DAYS_INTERVAL: overdue when lastCompleted + interval < today', () => {
		const res = evaluateRoutine(
			{
				recurrenceType: 'DAYS_INTERVAL',
				frequencyDays: 7,
				targetDaysOfWeek: null,
				lastCompletedDate: '2026-11-16'
			},
			today
		);
		expect(res.status).toBe('OVERDUE');
		expect(res.nextDueDate).toBe('2026-11-23');
		expect(res.daysOverdue).toBe(2);
		expect(res.isDueOrOverdue).toBe(true);
		expect(res.onTimeIfCompletedToday).toBe(false);
	});

	test('DAYS_INTERVAL: completed today pushes nextDueDate forward by interval', () => {
		const res = evaluateRoutine(
			{
				recurrenceType: 'DAYS_INTERVAL',
				frequencyDays: 3,
				targetDaysOfWeek: null,
				lastCompletedDate: today
			},
			today
		);
		expect(res.status).toBe('COMPLETED_TODAY');
		expect(res.nextDueDate).toBe('2026-11-28');
		expect(res.daysUntilDue).toBe(3);
		expect(res.isDueOrOverdue).toBe(false);
	});

	test('WEEKLY_DAYS: missed Monday when today is Wednesday (Mon/Fri schedule) is OVERDUE', () => {
		const res = evaluateRoutine(
			{
				recurrenceType: 'WEEKLY_DAYS',
				frequencyDays: null,
				targetDaysOfWeek: [1, 5], // Mon, Fri
				lastCompletedDate: '2026-11-20' // Previous Friday
			},
			today // Wednesday
		);
		expect(res.status).toBe('OVERDUE');
		expect(res.nextDueDate).toBe('2026-11-23'); // Missed Monday
		expect(res.daysOverdue).toBe(2);
	});

	test('WEEKLY_DAYS: if today is a target weekday, status is DUE_TODAY', () => {
		const res = evaluateRoutine(
			{
				recurrenceType: 'WEEKLY_DAYS',
				frequencyDays: null,
				targetDaysOfWeek: [1, 3], // Mon, Wed
				lastCompletedDate: '2026-11-18' // Last Wed (missed Mon 23rd)
			},
			today // Wed 25th
		);
		expect(res.status).toBe('DUE_TODAY');
		expect(res.nextDueDate).toBe(today);
		expect(res.onTimeIfCompletedToday).toBe(true);
	});

	test('WEEKLY_DAYS: completed today moves nextDueDate to next scheduled weekday', () => {
		const next = computeNextDueDate(
			{
				recurrenceType: 'WEEKLY_DAYS',
				frequencyDays: null,
				targetDaysOfWeek: [3, 7], // Wed, Sun
				lastCompletedDate: today // Wed 25th
			},
			today
		);
		expect(next).toBe('2026-11-29'); // Sunday
	});

	test('describeRecurrence formats readable English descriptions', () => {
		expect(
			describeRecurrence({
				recurrenceType: 'DAYS_INTERVAL',
				frequencyDays: 1,
				targetDaysOfWeek: null
			})
		).toBe('Every day');
		expect(
			describeRecurrence({
				recurrenceType: 'DAYS_INTERVAL',
				frequencyDays: 7,
				targetDaysOfWeek: null
			})
		).toBe('Every week');
		expect(
			describeRecurrence({
				recurrenceType: 'DAYS_INTERVAL',
				frequencyDays: 14,
				targetDaysOfWeek: null
			})
		).toBe('Every 2 weeks');
		expect(
			describeRecurrence({
				recurrenceType: 'WEEKLY_DAYS',
				frequencyDays: null,
				targetDaysOfWeek: [4, 1]
			})
		).toBe('Every Mon, Thu');
	});
});
