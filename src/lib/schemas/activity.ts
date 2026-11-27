import { z } from 'zod';
import { tagNamesListSchema } from './tag.js';

export const activitySchema = z.object({
	name: z.string().trim().min(1, 'Activity name is required').max(100, 'Max 100 characters'),
	description: z.string().trim().max(500).optional().nullable(),
	categoryId: z.string().uuid().optional().nullable(),
	newCategoryName: z.string().trim().max(60).optional().nullable(),
	focusLevel: z.enum(['LOW', 'MEDIUM', 'HIGH']).default('HIGH'),
	defaultEstimatedMinutes: z.preprocess(
		(v) => (v === '' || v === null || v === undefined ? null : Number(v)),
		z.number().int().min(1).max(720).nullable().optional()
	),
	tagNames: tagNamesListSchema
});

export const manualSessionFormSchema = z
	.object({
		startAt: z.string().min(1, 'Start time is required'),
		endAt: z.string().min(1, 'End time is required'),
		todoId: z.string().uuid().optional().nullable(),
		notes: z.string().trim().max(500).optional().nullable()
	})
	.refine(
		(data) => {
			const s = new Date(data.startAt).getTime();
			const e = new Date(data.endAt).getTime();
			return !Number.isNaN(s) && !Number.isNaN(e) && e >= s;
		},
		{
			message: 'End time must be after or equal to start time',
			path: ['endAt']
		}
	);
