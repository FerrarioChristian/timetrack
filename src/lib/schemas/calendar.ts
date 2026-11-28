import { z } from 'zod';

export const dailyPlanItemSchema = z
	.object({
		date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid date format (YYYY-MM-DD)'),
		title: z.string().trim().max(140).optional().default(''),
		itemType: z.enum(['WORK_TARGET', 'EVENT', 'PERSONAL']),
		plannedHours: z.coerce.number().min(0).max(24).optional().nullable(),
		plannedMinutes: z.coerce.number().int().min(0).max(1440).optional().nullable(),
		activityId: z.string().uuid().optional().nullable(),
		categoryId: z.string().uuid().optional().nullable(),
		startTime: z
			.string()
			.trim()
			.regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use HH:mm format')
			.optional()
			.nullable()
			.or(z.literal('')),
		notes: z.string().trim().max(1000).optional().nullable()
	})
	.superRefine((d, ctx) => {
		if (d.itemType === 'WORK_TARGET') {
			if (!d.activityId) {
				ctx.addIssue({
					code: 'custom',
					message: 'Select an activity for this block',
					path: ['activityId']
				});
			}
			const mins =
				d.plannedMinutes && d.plannedMinutes > 0
					? d.plannedMinutes
					: Math.round((d.plannedHours ?? 0) * 60);
			if (mins <= 0) {
				ctx.addIssue({
					code: 'custom',
					message: 'Duration must be greater than 0',
					path: ['plannedMinutes']
				});
			}
		} else if (!d.title || d.title.trim().length === 0) {
			ctx.addIssue({
				code: 'custom',
				message: 'Title is required',
				path: ['title']
			});
		}
	});
