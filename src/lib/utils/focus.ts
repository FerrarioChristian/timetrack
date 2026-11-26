export type FocusLevel = 'LOW' | 'MEDIUM' | 'HIGH';
export type TimeSlot = 'MORNING' | 'AFTERNOON' | 'EVENING' | 'FLEXIBLE';

export const FOCUS_LEVELS: readonly FocusLevel[] = ['HIGH', 'MEDIUM', 'LOW'] as const;
export const TIME_SLOTS: readonly TimeSlot[] = [
	'MORNING',
	'AFTERNOON',
	'EVENING',
	'FLEXIBLE'
] as const;

export interface FocusLevelMeta {
	level: FocusLevel;
	label: string;
	shortLabel: string;
	description: string;
	dotClass: string;
	barClass: string;
	badgeClass: string;
	hex: string;
}

export const FOCUS_LEVEL_META: Record<FocusLevel, FocusLevelMeta> = {
	LOW: {
		level: 'LOW',
		label: 'No Brain',
		shortLabel: 'Low',
		description: 'Low concentration — can be combined with podcasts, videos, or other light tasks.',
		dotClass: 'bg-emerald-500',
		barClass: 'bg-emerald-500',
		badgeClass: 'border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
		hex: '#10b981'
	},
	MEDIUM: {
		level: 'MEDIUM',
		label: 'Medium Focus',
		shortLabel: 'Medium',
		description:
			'Moderate attention — compatible with passive or light background activities only.',
		dotClass: 'bg-amber-500',
		barClass: 'bg-amber-500',
		badgeClass: 'border-amber-500/35 bg-amber-500/10 text-amber-700 dark:text-amber-300',
		hex: '#f59e0b'
	},
	HIGH: {
		level: 'HIGH',
		label: 'Deep Focus',
		shortLabel: 'High',
		description: 'Exclusive concentration required — avoid multitasking.',
		dotClass: 'bg-rose-500',
		barClass: 'bg-rose-500',
		badgeClass: 'border-rose-500/35 bg-rose-500/10 text-rose-700 dark:text-rose-300',
		hex: '#f43f5e'
	}
};

export const TIME_SLOT_META: Record<
	TimeSlot,
	{ slot: TimeSlot; label: string; sortOrder: number }
> = {
	MORNING: { slot: 'MORNING', label: 'Morning', sortOrder: 0 },
	AFTERNOON: { slot: 'AFTERNOON', label: 'Afternoon', sortOrder: 1 },
	EVENING: { slot: 'EVENING', label: 'Evening', sortOrder: 2 },
	FLEXIBLE: { slot: 'FLEXIBLE', label: 'Flexible', sortOrder: 3 }
};

export function getFocusMeta(level: string | null | undefined): FocusLevelMeta {
	if (level === 'LOW' || level === 'MEDIUM' || level === 'HIGH') {
		return FOCUS_LEVEL_META[level];
	}
	return FOCUS_LEVEL_META.HIGH;
}

export function getTimeSlotMeta(slot: string | null | undefined) {
	if (slot === 'MORNING' || slot === 'AFTERNOON' || slot === 'EVENING' || slot === 'FLEXIBLE') {
		return TIME_SLOT_META[slot];
	}
	return TIME_SLOT_META.FLEXIBLE;
}

export interface ActiveSessionFocusRef {
	id: string;
	activityId: string;
	activityName: string;
	focusLevel: FocusLevel;
}

export interface FocusCompatibilityResult<T extends ActiveSessionFocusRef = ActiveSessionFocusRef> {
	compatible: boolean;
	conflicting: T[];
	reason: string | null;
}

/**
 * Determines whether starting an activity with `incomingLevel` conflicts with
 * currently active sessions:
 * - No active sessions -> compatible.
 * - Incoming HIGH conflicts with ANY active session.
 * - Any active HIGH conflicts with ANY incoming session.
 * - Incoming MEDIUM conflicts with active MEDIUM (compatible with LOW only).
 * - Incoming LOW is compatible with active LOW or MEDIUM.
 */
export function checkFocusCompatibility<T extends ActiveSessionFocusRef>(
	activeSessions: T[],
	incomingLevel: FocusLevel,
	incomingActivityId?: string
): FocusCompatibilityResult<T> {
	const others = incomingActivityId
		? activeSessions.filter((s) => s.activityId !== incomingActivityId)
		: activeSessions;

	if (others.length === 0) {
		return { compatible: true, conflicting: [], reason: null };
	}

	if (incomingLevel === 'HIGH') {
		return {
			compatible: false,
			conflicting: others,
			reason: 'Deep Focus activities require exclusive attention.'
		};
	}

	const highActive = others.filter((s) => s.focusLevel === 'HIGH');
	if (highActive.length > 0) {
		return {
			compatible: false,
			conflicting: highActive,
			reason: 'You already have a Deep Focus session running.'
		};
	}

	if (incomingLevel === 'MEDIUM') {
		const mediumActive = others.filter((s) => s.focusLevel === 'MEDIUM');
		if (mediumActive.length > 0) {
			return {
				compatible: false,
				conflicting: mediumActive,
				reason: 'Running two Medium Focus activities at once can split your attention.'
			};
		}
	}

	return { compatible: true, conflicting: [], reason: null };
}
