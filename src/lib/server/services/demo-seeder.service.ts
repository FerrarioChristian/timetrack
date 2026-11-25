import { and, eq, gte, sql } from 'drizzle-orm';
import { db } from '#lib/server/db/index.js';
import {
	activities,
	activitySessions,
	categories,
	dailyPlanItems,
	goals,
	routineChecklistItems,
	routineCompletions,
	routines,
	users,
	type User
} from '#lib/server/db/schema.js';
import { hashPassword } from '#lib/server/auth/password.js';
import { addDays, startOfIsoWeek, toLocalDateString, zonedDateTimeToUtc } from '#lib/utils/date.js';

export const DEMO_USERNAME = 'demo';
export const DEMO_PASSWORD = 'demo1234';

/**
 * Ensures the `demo` user exists and is populated with a clean, realistic English
 * productivity dataset. Strictly scoped to the demo user and completely idempotent.
 */
export async function ensureDemoUserSeeded(): Promise<User> {
	let [demoUser] = await db.select().from(users).where(eq(users.username, DEMO_USERNAME)).limit(1);

	if (!demoUser) {
		const passwordHash = await hashPassword(DEMO_PASSWORD);
		[demoUser] = await db
			.insert(users)
			.values({
				username: DEMO_USERNAME,
				passwordHash,
				timezone: 'Europe/Rome'
			})
			.returning();
	}

	const tz = demoUser.timezone;
	const now = new Date();
	const todayStr = toLocalDateString(now, tz);

	// 1. Categories & Activities
	const existingCats = await db.select().from(categories).where(eq(categories.userId, demoUser.id));

	let devActivityId: string;
	let devopsActivityId: string;
	let studyActivityId: string;
	let fitnessActivityId: string;

	if (existingCats.length === 0) {
		const [catDev, catDevops, catStudy, catHealth] = await db
			.insert(categories)
			.values([
				{ userId: demoUser.id, name: 'Software Engineering', color: 'blue' },
				{ userId: demoUser.id, name: 'DevOps & Cloud', color: 'cyan' },
				{ userId: demoUser.id, name: 'Research & Study', color: 'violet' },
				{ userId: demoUser.id, name: 'Health & Fitness', color: 'emerald' }
			])
			.returning();

		const [actDev, actDevops, actStudy, actFitness] = await db
			.insert(activities)
			.values([
				{
					userId: demoUser.id,
					categoryId: catDev.id,
					name: 'Full-Stack Architecture',
					description: 'SvelteKit 5, TypeScript APIs, and database design'
				},
				{
					userId: demoUser.id,
					categoryId: catDevops.id,
					name: 'Containers & CI/CD',
					description: 'Docker multi-stage builds, PostgreSQL tuning, and home-lab ops'
				},
				{
					userId: demoUser.id,
					categoryId: catStudy.id,
					name: 'Algorithms & Systems',
					description: 'Distributed systems reading and problem-solving practice'
				},
				{
					userId: demoUser.id,
					categoryId: catHealth.id,
					name: 'Running & Mobility',
					description: 'Zone 2 cardio and post-run stretching'
				}
			])
			.returning();

		devActivityId = actDev.id;
		devopsActivityId = actDevops.id;
		studyActivityId = actStudy.id;
		fitnessActivityId = actFitness.id;

		// 2. Goals (Weekly Targets & Limits)
		await db.insert(goals).values([
			{
				userId: demoUser.id,
				categoryId: catDev.id,
				period: 'WEEKLY',
				goalType: 'TARGET',
				targetMinutes: 15 * 60
			},
			{
				userId: demoUser.id,
				activityId: actDevops.id,
				period: 'WEEKLY',
				goalType: 'TARGET',
				targetMinutes: 6 * 60
			},
			{
				userId: demoUser.id,
				categoryId: catStudy.id,
				period: 'WEEKLY',
				goalType: 'TARGET',
				targetMinutes: 8 * 60
			},
			{
				userId: demoUser.id,
				categoryId: catHealth.id,
				period: 'WEEKLY',
				goalType: 'LIMIT',
				targetMinutes: 5 * 60
			}
		]);
	} else {
		const userActs = await db.select().from(activities).where(eq(activities.userId, demoUser.id));
		devActivityId =
			userActs.find((a) => a.name === 'Full-Stack Architecture')?.id ?? userActs[0]?.id;
		devopsActivityId = userActs.find((a) => a.name === 'Containers & CI/CD')?.id ?? userActs[0]?.id;
		studyActivityId =
			userActs.find((a) => a.name === 'Algorithms & Systems')?.id ?? userActs[0]?.id;
		fitnessActivityId =
			userActs.find((a) => a.name === 'Running & Mobility')?.id ?? userActs[0]?.id;
	}

	// 3. Fresh Weekly Activity Sessions
	if (devActivityId) {
		await ensureFreshDemoSessions(demoUser, {
			devActivityId,
			devopsActivityId,
			studyActivityId,
			fitnessActivityId
		});
	}

	// 4. Routines + Checklist Items + Historical Completions
	const [{ count: routineCount }] = await db
		.select({ count: sql<number>`count(*)::int` })
		.from(routines)
		.where(eq(routines.userId, demoUser.id));

	if (routineCount === 0) {
		await seedDemoRoutines(demoUser, todayStr, tz, {
			devActivityId,
			studyActivityId,
			fitnessActivityId
		});
	}

	// 5. Daily Plan Items (scoped strictly to demoUser!)
	const [{ count: planCount }] = await db
		.select({ count: sql<number>`count(*)::int` })
		.from(dailyPlanItems)
		.where(eq(dailyPlanItems.userId, demoUser.id));

	if (planCount === 0) {
		const yesterdayStr = addDays(todayStr, -1);
		const tomorrowStr = addDays(todayStr, 1);

		await db.insert(dailyPlanItems).values([
			{
				userId: demoUser.id,
				activityId: devActivityId ?? null,
				date: yesterdayStr,
				title: 'Refactor auth middleware & schema',
				itemType: 'WORK_TARGET',
				plannedMinutes: 240,
				completed: true,
				sortOrder: 0,
				notes: 'Completed Drizzle schema and session tokens'
			},
			{
				userId: demoUser.id,
				activityId: devActivityId ?? null,
				date: todayStr,
				title: '4h Deep Work — TimeTrack UI',
				itemType: 'WORK_TARGET',
				plannedMinutes: 240,
				completed: false,
				sortOrder: 0,
				notes: 'Focus on dashboard charts and routine session runner'
			},
			{
				userId: demoUser.id,
				date: todayStr,
				title: 'Weekly architecture sync',
				itemType: 'EVENT',
				startTime: '11:00',
				completed: true,
				sortOrder: 1,
				notes: 'Reviewed API contracts and deployment plan'
			},
			{
				userId: demoUser.id,
				date: todayStr,
				title: 'Review home-lab backups',
				itemType: 'PERSONAL',
				startTime: '18:30',
				completed: false,
				sortOrder: 2
			},
			{
				userId: demoUser.id,
				activityId: devActivityId ?? null,
				date: tomorrowStr,
				title: '6h Feature Sprint',
				itemType: 'WORK_TARGET',
				plannedMinutes: 360,
				completed: false,
				sortOrder: 0
			},
			{
				userId: demoUser.id,
				date: tomorrowStr,
				title: 'Grocery shopping & meal prep',
				itemType: 'PERSONAL',
				completed: false,
				sortOrder: 1
			}
		]);
	}

	return demoUser;
}

export async function ensureFreshDemoSessions(
	demoUser: User,
	actIds?: {
		devActivityId: string;
		devopsActivityId: string;
		studyActivityId: string;
		fitnessActivityId: string;
	}
): Promise<void> {
	const tz = demoUser.timezone;
	const now = new Date();
	const todayStr = toLocalDateString(now, tz);
	const mondayStr = startOfIsoWeek(todayStr);
	const weekStartUtc = zonedDateTimeToUtc(mondayStr, 0, 0, 0, tz);

	const existingWeekSessions = await db
		.select({ id: activitySessions.id })
		.from(activitySessions)
		.where(
			and(eq(activitySessions.userId, demoUser.id), gte(activitySessions.startAt, weekStartUtc))
		);

	if (existingWeekSessions.length >= 3) {
		return;
	}

	let ids = actIds;
	if (!ids) {
		const userActs = await db.select().from(activities).where(eq(activities.userId, demoUser.id));
		if (userActs.length === 0) return;
		ids = {
			devActivityId:
				userActs.find((a) => a.name === 'Full-Stack Architecture')?.id ?? userActs[0].id,
			devopsActivityId: userActs.find((a) => a.name === 'Containers & CI/CD')?.id ?? userActs[0].id,
			studyActivityId:
				userActs.find((a) => a.name === 'Algorithms & Systems')?.id ?? userActs[0].id,
			fitnessActivityId: userActs.find((a) => a.name === 'Running & Mobility')?.id ?? userActs[0].id
		};
	}

	const sessionsToInsert: Array<{
		userId: string;
		activityId: string;
		startAt: Date;
		endAt: Date;
		notes?: string;
	}> = [];

	const addIfValid = (
		activityId: string,
		dateStr: string,
		startH: number,
		startM: number,
		endH: number,
		endM: number,
		notes?: string
	) => {
		const startAt = zonedDateTimeToUtc(dateStr, startH, startM, 0, tz);
		const endAt = zonedDateTimeToUtc(dateStr, endH, endM, 0, tz);
		if (startAt < endAt && endAt <= now) {
			sessionsToInsert.push({ userId: demoUser.id, activityId, startAt, endAt, notes });
		}
	};

	// Previous week (for 14-day trend charts!)
	const prevWeekMon = addDays(mondayStr, -7);
	addIfValid(ids.devActivityId, prevWeekMon, 9, 30, 12, 30, 'API endpoint design');
	addIfValid(ids.studyActivityId, addDays(prevWeekMon, 1), 14, 0, 16, 0, 'Database indexing notes');
	addIfValid(ids.devopsActivityId, addDays(prevWeekMon, 2), 10, 0, 12, 15, 'Docker compose setup');
	addIfValid(ids.devActivityId, addDays(prevWeekMon, 3), 9, 0, 12, 45, 'Frontend components');
	addIfValid(ids.fitnessActivityId, addDays(prevWeekMon, 4), 17, 30, 18, 30, '8km tempo run');

	// Current week
	addIfValid(ids.devActivityId, mondayStr, 9, 30, 13, 0, 'Core domain architecture');
	addIfValid(ids.studyActivityId, mondayStr, 14, 30, 16, 30, 'System design study');
	addIfValid(ids.devopsActivityId, addDays(mondayStr, 1), 10, 0, 12, 30, 'PostgreSQL migrations');
	addIfValid(ids.fitnessActivityId, addDays(mondayStr, 1), 18, 0, 19, 0, 'Easy 6km jog');
	addIfValid(ids.devActivityId, addDays(mondayStr, 2), 13, 30, 17, 15, 'Interactive charts');
	addIfValid(ids.studyActivityId, addDays(mondayStr, 2), 9, 30, 11, 30, 'Graph algorithms');

	// Today relative sessions (always valid regardless of time of day)
	const fiftyMinsAgo = new Date(now.getTime() - 50 * 60_000);
	const fiveMinsAgo = new Date(now.getTime() - 5 * 60_000);
	sessionsToInsert.push({
		userId: demoUser.id,
		activityId: ids.devopsActivityId,
		startAt: fiftyMinsAgo,
		endAt: fiveMinsAgo,
		notes: 'Container healthchecks & smoke tests'
	});

	if (sessionsToInsert.length > 0) {
		await db.insert(activitySessions).values(sessionsToInsert);
	}
}

async function seedDemoRoutines(
	demoUser: User,
	todayStr: string,
	tz: string,
	actIds: {
		devActivityId?: string;
		studyActivityId?: string;
		fitnessActivityId?: string;
	}
): Promise<void> {
	interface SeedRoutineDef {
		name: string;
		description: string;
		sessionGroup: string;
		estimatedMinutes: number;
		recurrenceType: 'DAYS_INTERVAL' | 'WEEKLY_DAYS';
		frequencyDays?: number;
		targetDaysOfWeek?: number[];
		daysSinceLast: number;
		activityId?: string;
		checklist: string[];
	}

	const defs: SeedRoutineDef[] = [
		// Group 1: Deep Work Setup
		{
			name: 'Inbox Zero & Priority Triage',
			description: 'Clear notifications and pick top 3 focus outcomes for the day',
			sessionGroup: 'Deep Work Setup',
			estimatedMinutes: 10,
			recurrenceType: 'DAYS_INTERVAL',
			frequencyDays: 1,
			daysSinceLast: 1,
			activityId: actIds.devActivityId,
			checklist: ['Process unread emails', 'Check calendar blocks', 'Write top 3 daily priorities']
		},
		{
			name: 'Security & Credentials Audit',
			description: 'Review SSH keys, dependency alerts, and backup integrity',
			sessionGroup: 'Deep Work Setup',
			estimatedMinutes: 15,
			recurrenceType: 'DAYS_INTERVAL',
			frequencyDays: 7,
			daysSinceLast: 9, // Overdue by 2 days!
			checklist: [
				'Check GitHub Dependabot alerts',
				'Verify automated DB backup',
				'Review active tokens'
			]
		},
		{
			name: 'Desk & Workspace Reset',
			description: 'Declutter desk, wipe monitor, close unused browser tabs',
			sessionGroup: 'Deep Work Setup',
			estimatedMinutes: 5,
			recurrenceType: 'DAYS_INTERVAL',
			frequencyDays: 2,
			daysSinceLast: 2,
			checklist: ['Clear desk surface', 'Close stale tabs', 'Refill water bottle']
		},
		// Group 2: Home & Environment
		{
			name: 'Quick Kitchen Reset',
			description: 'Load dishwasher, wipe countertops, prep coffee station',
			sessionGroup: 'Home & Environment',
			estimatedMinutes: 10,
			recurrenceType: 'DAYS_INTERVAL',
			frequencyDays: 1,
			daysSinceLast: 1,
			checklist: ['Load dishwasher', 'Wipe stove and sink', 'Restock coffee beans']
		},
		{
			name: 'Water Indoor Plants',
			description: 'Check soil moisture and rotate pots toward sunlight',
			sessionGroup: 'Home & Environment',
			estimatedMinutes: 6,
			recurrenceType: 'DAYS_INTERVAL',
			frequencyDays: 4,
			daysSinceLast: 4,
			checklist: ['Check living room plants', 'Water herbs on balcony', 'Mist fern leaves']
		},
		{
			name: 'Weekly Laundry & Linens',
			description: 'Wash, hang, and fold weekly laundry',
			sessionGroup: 'Home & Environment',
			estimatedMinutes: 20,
			recurrenceType: 'WEEKLY_DAYS',
			targetDaysOfWeek: [7], // Sunday
			daysSinceLast: 3,
			checklist: ['Sort colors and whites', 'Run eco wash cycle', 'Fold and put away']
		},
		// Group 3: Health & Habits
		{
			name: 'Morning Mobility Flow',
			description: 'Dynamic shoulder, hip, and thoracic spine warm-up',
			sessionGroup: 'Health & Habits',
			estimatedMinutes: 12,
			recurrenceType: 'DAYS_INTERVAL',
			frequencyDays: 1,
			daysSinceLast: 1,
			activityId: actIds.fitnessActivityId,
			checklist: [
				'Cat-cow & thoracic rotations',
				'Hip flexor stretch (2m)',
				'Hamstring & ankle mobility'
			]
		},
		{
			name: 'Evening Walk & Screen Wind-down',
			description: 'Unplug from screens and take a brisk 15-minute walk',
			sessionGroup: 'Health & Habits',
			estimatedMinutes: 15,
			recurrenceType: 'DAYS_INTERVAL',
			frequencyDays: 2,
			daysSinceLast: 1, // Upcoming
			checklist: ['Enable Do Not Disturb', '15m outdoor walk', 'Prep tomorrow clothes']
		},
		{
			name: 'Hydration & Supplements Check',
			description: 'Vitamin D, electrolytes, and daily water goal check',
			sessionGroup: 'Health & Habits',
			estimatedMinutes: 3,
			recurrenceType: 'DAYS_INTERVAL',
			frequencyDays: 1,
			daysSinceLast: 1,
			checklist: ['Take daily vitamins', 'Fill 1L carafe', 'Log morning weight']
		},
		// Group 4: Learning & Growth
		{
			name: 'Technical Reading Sprint',
			description: 'Read 15 pages of engineering book or RFC paper',
			sessionGroup: 'Learning & Growth',
			estimatedMinutes: 20,
			recurrenceType: 'DAYS_INTERVAL',
			frequencyDays: 2,
			daysSinceLast: 2,
			activityId: actIds.studyActivityId,
			checklist: [
				'Read 15 focused pages',
				'Highlight key takeaways',
				'Summarize 3 notes in Markdown'
			]
		},
		{
			name: 'Weekly Retrospective',
			description: 'Review tracked hours, goal progress, and routine consistency',
			sessionGroup: 'Learning & Growth',
			estimatedMinutes: 15,
			recurrenceType: 'WEEKLY_DAYS',
			targetDaysOfWeek: [5], // Friday
			daysSinceLast: 4,
			checklist: [
				'Inspect TimeTrack weekly stats',
				'Calibrate routine estimates',
				'Plan next week targets'
			]
		}
	];

	const createdRoutines: Array<{ id: string; estimatedMinutes: number; daysSinceLast: number }> =
		[];

	for (const def of defs) {
		const lastDateStr = addDays(todayStr, -def.daysSinceLast);
		const lastAt = zonedDateTimeToUtc(lastDateStr, 9, 30, 0, tz);

		const [inserted] = await db
			.insert(routines)
			.values({
				userId: demoUser.id,
				activityId: def.activityId ?? null,
				name: def.name,
				description: def.description,
				sessionGroup: def.sessionGroup,
				estimatedMinutes: def.estimatedMinutes,
				recurrenceType: def.recurrenceType,
				frequencyDays: def.recurrenceType === 'DAYS_INTERVAL' ? (def.frequencyDays ?? 7) : null,
				targetDaysOfWeek:
					def.recurrenceType === 'WEEKLY_DAYS' ? (def.targetDaysOfWeek ?? [1]) : null,
				lastCompletedAt: lastAt,
				lastCompletedDate: lastDateStr
			})
			.returning();

		if (def.checklist.length > 0) {
			await db.insert(routineChecklistItems).values(
				def.checklist.map((label, idx) => ({
					routineId: inserted.id,
					label,
					sortOrder: idx
				}))
			);
		}

		createdRoutines.push({
			id: inserted.id,
			estimatedMinutes: def.estimatedMinutes,
			daysSinceLast: def.daysSinceLast
		});
	}

	// Historical completions over the past 35 days for a vibrant Consistency Heatmap!
	const historyRows: Array<{
		userId: string;
		routineId: string;
		completedAt: Date;
		completedDate: string;
		actualDurationSeconds: number;
		onTime: boolean;
		notes: string;
	}> = [];

	// Always log each routine's `lastCompletedDate`
	for (const r of createdRoutines) {
		const dStr = addDays(todayStr, -r.daysSinceLast);
		historyRows.push({
			userId: demoUser.id,
			routineId: r.id,
			completedAt: zonedDateTimeToUtc(dStr, 9, 30, 0, tz),
			completedDate: dStr,
			actualDurationSeconds: Math.max(60, Math.round(r.estimatedMinutes * 60 * 0.95)),
			onTime: true,
			notes: 'Completed on schedule'
		});
	}

	// Deterministic pseudo-pattern over past 42 days (preserving current streak!)
	for (let dayOffset = 1; dayOffset <= 42; dayOffset++) {
		// Leave a realistic gap only around day 11 and day 23 (keeps a 10-day active streak!)
		if (dayOffset === 11 || dayOffset === 23 || dayOffset === 31) continue;

		const dStr = addDays(todayStr, -dayOffset);
		const countForDay = (dayOffset % 4) + 1; // 1 to 4 completions/day
		for (let i = 0; i < countForDay; i++) {
			const r = createdRoutines[(dayOffset + i * 3) % createdRoutines.length];
			// Avoid duplicating the exact lastCompletedDate entry
			if (dayOffset === r.daysSinceLast) continue;

			const variance = ((dayOffset + i) % 3) - 1; // -1, 0, +1
			const actualSec = Math.max(90, r.estimatedMinutes * 60 + variance * 45);
			historyRows.push({
				userId: demoUser.id,
				routineId: r.id,
				completedAt: zonedDateTimeToUtc(dStr, 8 + i * 2, 15, 0, tz),
				completedDate: dStr,
				actualDurationSeconds: actualSec,
				onTime: dayOffset % 9 !== 0,
				notes: 'Demo historical log'
			});
		}
	}

	if (historyRows.length > 0) {
		await db.insert(routineCompletions).values(historyRows);
	}
}
