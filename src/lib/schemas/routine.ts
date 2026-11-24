import { z } from 'zod';

export const routineSchema = z
	.object({
		name: z.string().trim().min(1, 'Routine name is required').max(120),
		description: z.string().trim().max(500).optional().nullable(),
		sessionGroup: z.string().trim().min(1, 'Session group is required').max(80),
		estimatedMinutes: z.coerce.number().int().min(1).max(360).default(5),
		recurrenceType: z.enum(['DAYS_INTERVAL', 'WEEKLY_DAYS']).default('DAYS_INTERVAL'),
		frequencyDays: z.coerce.number().int().min(1).max(365).optional().nullable(),
		targetDaysOfWeek: z.array(z.coerce.number().int().min(1).max(7)).optional().nullable(),
		activityId: z.string().uuid().optional().nullable(),
		checklistItems: z.array(z.string().trim().min(1).max(160)).max(30).default([])
	})
	.refine(
		(d) =>
			d.recurrenceType !== 'WEEKLY_DAYS' ||
			(Array.isArray(d.targetDaysOfWeek) && d.targetDaysOfWeek.length > 0),
		{
			message: 'Select at least one weekday',
			path: ['targetDaysOfWeek']
		}
	);

export const batchSessionCompletionSchema = z.object({
	items: z
		.array(
			z.object({
				routineId: z.string().uuid(),
				actualDurationSeconds: z.number().int().min(1).max(86400),
				notes: z.string().max(300).optional().nullable()
			})
		)
		.min(1)
		.max(100)
});

export const updateEstimateSchema = z.object({
	estimatedMinutes: z.number().int().min(1).max(360)
});
