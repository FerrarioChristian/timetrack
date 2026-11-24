import { z } from 'zod';

export const goalSchema = z
	.object({
		period: z.enum(['WEEKLY', 'MONTHLY']),
		goalType: z.enum(['TARGET', 'LIMIT']).default('TARGET'),
		scope: z.enum(['global', 'category', 'activity']),
		categoryId: z.string().uuid().optional().nullable(),
		activityId: z.string().uuid().optional().nullable(),
		hours: z.coerce.number().int().min(0).max(999),
		minutes: z.coerce.number().int().min(0).max(59).default(0)
	})
	.refine((d) => d.hours * 60 + d.minutes > 0, {
		message: 'Target duration must be greater than 0 minutes',
		path: ['hours']
	})
	.refine((d) => d.scope !== 'category' || Boolean(d.categoryId), {
		message: 'Please select a category',
		path: ['categoryId']
	})
	.refine((d) => d.scope !== 'activity' || Boolean(d.activityId), {
		message: 'Please select an activity',
		path: ['activityId']
	});

export type GoalFormInput = z.infer<typeof goalSchema>;
