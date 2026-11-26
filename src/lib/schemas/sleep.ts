import { z } from 'zod';

const hhmmRegex = /^([01]\d|2[0-3]):[0-5]\d$/;
const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

export const sleepLogSchema = z.object({
	date: z.string().regex(dateRegex, 'Use YYYY-MM-DD date'),
	bedTime: z
		.string()
		.trim()
		.refine((v) => v === '' || hhmmRegex.test(v), 'Use HH:MM format')
		.optional()
		.nullable(),
	wakeTime: z
		.string()
		.trim()
		.refine((v) => v === '' || hhmmRegex.test(v), 'Use HH:MM format')
		.optional()
		.nullable(),
	durationMinutes: z.coerce.number().int().min(15).max(1440),
	quality: z.preprocess(
		(v) => (v === '' || v === null || v === undefined ? null : Number(v)),
		z.number().int().min(1).max(5).nullable().optional()
	),
	notes: z.string().trim().max(400).optional().nullable()
});

export const scheduleSettingsSchema = z.object({
	wakeTime: z.string().regex(hhmmRegex, 'Use HH:MM format'),
	bedTime: z.string().regex(hhmmRegex, 'Use HH:MM format'),
	sleepTargetMinutes: z.coerce.number().int().min(180).max(960)
});
