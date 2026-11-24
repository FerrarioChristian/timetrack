import { fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { categorySchema } from '#lib/schemas/category.js';
import {
	createCategory,
	deleteCategory,
	listCategoriesWithCounts,
	updateCategory
} from '#lib/server/services/category.service.js';

export const load: PageServerLoad = async ({ locals }) => {
	const userId = locals.user!.id;
	const categories = await listCategoriesWithCounts(userId);
	return { categories };
};

export const actions: Actions = {
	create: async ({ locals, request }) => {
		const formData = await request.formData();
		const parsed = categorySchema.safeParse({
			name: formData.get('name'),
			color: formData.get('color') || 'blue'
		});
		if (!parsed.success) {
			return fail(400, { error: parsed.error.issues[0]?.message ?? 'Invalid input' });
		}
		const res = await createCategory(locals.user!.id, parsed.data);
		if (!res.ok) {
			return fail(409, { error: 'A category with this name already exists.' });
		}
		return { ok: true };
	},

	update: async ({ locals, request }) => {
		const formData = await request.formData();
		const id = String(formData.get('id') ?? '');
		if (!id) return fail(400, { error: 'Missing category ID' });

		const parsed = categorySchema.safeParse({
			name: formData.get('name'),
			color: formData.get('color') || 'blue'
		});
		if (!parsed.success) {
			return fail(400, { error: parsed.error.issues[0]?.message ?? 'Invalid input' });
		}

		const res = await updateCategory(locals.user!.id, id, parsed.data);
		if (!res.ok) {
			return fail(res.error === 'DUPLICATE' ? 409 : 404, {
				error:
					res.error === 'DUPLICATE'
						? 'A category with this name already exists.'
						: 'Category not found.'
			});
		}
		return { ok: true };
	},

	delete: async ({ locals, request }) => {
		const formData = await request.formData();
		const id = String(formData.get('id') ?? '');
		if (!id) return fail(400, { error: 'Missing category ID' });

		const res = await deleteCategory(locals.user!.id, id);
		if (!res.ok) return fail(404, { error: 'Category not found.' });
		return { ok: true };
	}
};
