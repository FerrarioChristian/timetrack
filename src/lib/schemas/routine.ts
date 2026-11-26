import { z } from 'zod';

const hhmmRegex = /^([01]\d|2[0-3]):[0-5]\d$/;

export const routineGroupSchema = z.object({
	name: z.string().trim().min(1, 'Group name is required').max(80),
	description: z.string().trim().max(300).optional().nullable(),
	categoryId: z.string().uuid().optional().nullable(),
	defaultTimeSlot: z.enum(['MORNING', 'AFTERNOON', 'EVENING', 'FLEXIBLE']).default('FLEXIBLE')
});

export const routineSchema = z
	.object({
		name: z.string().trim().min(1, 'Routine name is required').max(120),
		description: z.string().trim().max(500).optional().nullable(),
		groupId: z.string().uuid().optional().nullable(),
		newGroupName: z.string().trim().max(80).optional().nullable(),
		sessionGroup: z.string().trim().max(80).optional().nullable(),
		categoryId: z.string().uuid().optional().nullable(),
		focusLevel: z.enum(['LOW', 'MEDIUM', 'HIGH']).default('LOW'),
		timeSlot: z.enum(['MORNING', 'AFTERNOON', 'EVENING', 'FLEXIBLE']).default('FLEXIBLE'),
		preferredTime: z
			.string()
			.trim()
			.refine((val) => val === '' || hhmmRegex.test(val), 'Use HH:MM format')
			.optional()
			.nullable(),
		estimatedMinutes: z.coerce.number().int().min(1).max(360).default(5),
		recurrenceType: z.enum(['DAYS_INTERVAL', 'WEEKLY_DAYS']).default('DAYS_INTERVAL'),
		frequencyDays: z.coerce.number().int().min(1).max(365).optional().nullable(),
		targetDaysOfWeek: z.array(z.coerce.number().int().min(1).max(7)).optional().nullable(),
		activityId: z.string().uuid().optional().nullable(),
		checklistItems: z.array(z.string().trim().min(1).max(160)).max(30).default([])
	})
	.refine(
		(d) =>
			Boolean(d.groupId) ||
			Boolean(d.newGroupName && d.newGroupName.trim().length > 0) ||
			Boolean(d.sessionGroup && d.sessionGroup.trim().length > 0),
		{
			message: 'Select a routine group or enter a new group name',
			path: ['groupId']
		}
	)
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
