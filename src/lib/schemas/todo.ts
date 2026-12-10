import { z } from 'zod';

const hhmmRegex = /^([01]\d|2[0-3]):[0-5]\d$/;
const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

export const todoSchema = z.object({
	title: z.string().trim().min(1, 'Todo title is required').max(180),
	notes: z.string().trim().max(1000).optional().nullable(),
	estimatedMinutes: z.preprocess(
		(v) => (v === '' || v === null || v === undefined ? null : Number(v)),
		z.number().int().min(1).max(720).nullable().optional()
	),
	plannedDate: z
		.string()
		.trim()
		.refine((v) => v === '' || dateRegex.test(v), 'Invalid date')
		.optional()
		.nullable(),
	timeSlot: z.enum(['MORNING', 'AFTERNOON', 'EVENING', 'FLEXIBLE']).default('FLEXIBLE'),
	preferredTime: z
		.string()
		.trim()
		.refine((v) => v === '' || hhmmRegex.test(v), 'Use HH:MM format')
		.optional()
		.nullable(),
	focusLevelOverride: z.enum(['LOW', 'MEDIUM', 'HIGH']).optional().nullable()
});

export const startSessionApiSchema = z
	.object({
		activityId: z.string().uuid().optional().nullable(),
		planItemId: z.string().uuid().optional().nullable(),
		todoId: z.string().uuid().optional().nullable(),
		newTodoTitle: z.string().trim().max(180).optional().nullable(),
		stopActivityIds: z.array(z.string().uuid()).max(20).optional(),
		pomodoroMinutes: z.number().int().min(1).max(240).nullable().optional()
	})
	.refine((d) => Boolean(d.activityId || d.planItemId), {
		message: 'Activity or plan item is required'
	});

export const updatePomodoroSchema = z.object({
	durationMinutes: z.number().int().min(1).max(240).optional(),
	extendMinutes: z.number().int().min(1).max(120).optional(),
	clear: z.boolean().optional()
});

export const stopSessionWrapUpSchema = z.object({
	notes: z.string().trim().max(1000).optional().nullable(),
	markTodoDone: z.boolean().optional(),
	completedTodoIds: z.array(z.string().uuid()).max(50).optional(),
	markPlanItemDone: z.boolean().optional(),
	nextTodoTitle: z.string().trim().max(180).optional().nullable(),
	nextTodoPlannedDate: z
		.string()
		.trim()
		.refine((v) => v === '' || dateRegex.test(v), 'Invalid date')
		.optional()
		.nullable(),
	nextTodoEstimatedMinutes: z.preprocess(
		(v) => (v === '' || v === null || v === undefined ? null : Number(v)),
		z.number().int().min(1).max(720).nullable().optional()
	)
});
