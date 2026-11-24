import { z } from 'zod';

export const dailyPlanItemSchema = z
	.object({
		date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid date format (YYYY-MM-DD)'),
		title: z.string().trim().min(1, 'Title is required').max(140),
		itemType: z.enum(['WORK_TARGET', 'EVENT', 'PERSONAL']),
		plannedHours: z.coerce.number().min(0).max(24).optional().nullable(),
		plannedMinutes: z.coerce.number().int().min(0).max(1440).optional().nullable(),
		activityId: z.string().uuid().optional().nullable(),
		startTime: z
			.string()
			.trim()
			.regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use HH:mm format')
			.optional()
			.nullable()
			.or(z.literal('')),
		notes: z.string().trim().max(1000).optional().nullable()
	})
	.refine(
		(d) => {
			if (d.itemType !== 'WORK_TARGET') return true;
			const mins =
				d.plannedMinutes && d.plannedMinutes > 0
					? d.plannedMinutes
					: Math.round((d.plannedHours ?? 0) * 60);
			return mins > 0;
		},
		{
			message: 'Work targets require a planned duration greater than 0',
			path: ['plannedHours']
		}
	);
