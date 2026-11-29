export const CATEGORY_ICON_KEYS = [
	'folder',
	'code',
	'briefcase',
	'book-open',
	'dumbbell',
	'heart',
	'home',
	'utensils',
	'shopping-bag',
	'music',
	'camera',
	'gamepad-2',
	'palette',
	'wrench',
	'plane',
	'sparkles'
] as const;

export type CategoryIconKey = (typeof CATEGORY_ICON_KEYS)[number];

export interface CategoryIconMeta {
	key: CategoryIconKey;
	label: string;
}

export const CATEGORY_ICONS: readonly CategoryIconMeta[] = [
	{ key: 'folder', label: 'Folder' },
	{ key: 'code', label: 'Code' },
	{ key: 'briefcase', label: 'Work' },
	{ key: 'book-open', label: 'Study' },
	{ key: 'dumbbell', label: 'Fitness' },
	{ key: 'heart', label: 'Health' },
	{ key: 'home', label: 'Home' },
	{ key: 'utensils', label: 'Food' },
	{ key: 'shopping-bag', label: 'Errands' },
	{ key: 'music', label: 'Music' },
	{ key: 'camera', label: 'Photo' },
	{ key: 'gamepad-2', label: 'Gaming' },
	{ key: 'palette', label: 'Creative' },
	{ key: 'wrench', label: 'Tools' },
	{ key: 'plane', label: 'Travel' },
	{ key: 'sparkles', label: 'Personal' }
];

export function normalizeCategoryIcon(icon: string | null | undefined): CategoryIconKey {
	if (icon && (CATEGORY_ICON_KEYS as readonly string[]).includes(icon)) {
		return icon as CategoryIconKey;
	}
	return 'folder';
}
