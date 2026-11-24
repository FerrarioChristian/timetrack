import { z } from 'zod';
import { CATEGORY_COLORS } from '#lib/utils/colors.js';

export const categorySchema = z.object({
	name: z.string().trim().min(1, 'Category name is required').max(60, 'Max 60 characters'),
	color: z.enum(CATEGORY_COLORS).default('blue')
});

export type CategoryInput = z.infer<typeof categorySchema>;
