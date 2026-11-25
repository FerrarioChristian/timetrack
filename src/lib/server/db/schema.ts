import { relations, sql } from 'drizzle-orm';
import {
	boolean,
	check,
	date,
	index,
	integer,
	pgEnum,
	pgTable,
	smallint,
	text,
	timestamp,
	uniqueIndex,
	uuid
} from 'drizzle-orm/pg-core';

// --- Enums ---

export const goalPeriodEnum = pgEnum('goal_period', ['WEEKLY', 'MONTHLY']);
export const goalTypeEnum = pgEnum('goal_type', ['TARGET', 'LIMIT']);
export const recurrenceTypeEnum = pgEnum('recurrence_type', ['DAYS_INTERVAL', 'WEEKLY_DAYS']);
export const dailyPlanTypeEnum = pgEnum('daily_plan_type', ['WORK_TARGET', 'EVENT', 'PERSONAL']);

// --- Tables ---

export const users = pgTable('users', {
	id: uuid('id').defaultRandom().primaryKey(),
	username: text('username').notNull().unique(),
	passwordHash: text('password_hash').notNull(),
	timezone: text('timezone').notNull().default('Europe/Rome'),
	createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
});

export const authSessions = pgTable(
	'auth_sessions',
	{
		id: text('id').primaryKey(),
		userId: uuid('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
	},
	(t) => [index('auth_sessions_user_id_idx').on(t.userId)]
);

export const categories = pgTable(
	'categories',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		userId: uuid('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		name: text('name').notNull(),
		color: text('color').notNull().default('blue'),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
	},
	(t) => [
		uniqueIndex('categories_user_name_uidx').on(t.userId, t.name),
		index('categories_user_id_idx').on(t.userId)
	]
);

export const activities = pgTable(
	'activities',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		userId: uuid('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		categoryId: uuid('category_id').references(() => categories.id, { onDelete: 'set null' }),
		name: text('name').notNull(),
		description: text('description'),
		archivedAt: timestamp('archived_at', { withTimezone: true }),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
	},
	(t) => [
		index('activities_user_archived_idx').on(t.userId, t.archivedAt),
		index('activities_category_id_idx').on(t.categoryId)
	]
);

export const activitySessions = pgTable(
	'activity_sessions',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		userId: uuid('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		activityId: uuid('activity_id')
			.notNull()
			.references(() => activities.id, { onDelete: 'cascade' }),
		startAt: timestamp('start_at', { withTimezone: true }).notNull(),
		endAt: timestamp('end_at', { withTimezone: true }),
		notes: text('notes'),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
	},
	(t) => [
		uniqueIndex('activity_sessions_active_activity_uidx')
			.on(t.activityId)
			.where(sql`${t.endAt} IS NULL`),
		check(
			'activity_sessions_valid_range_chk',
			sql`${t.endAt} IS NULL OR ${t.endAt} >= ${t.startAt}`
		),
		index('activity_sessions_user_start_idx').on(t.userId, t.startAt),
		index('activity_sessions_activity_start_idx').on(t.activityId, t.startAt)
	]
);

export const goals = pgTable(
	'goals',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		userId: uuid('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		categoryId: uuid('category_id').references(() => categories.id, { onDelete: 'cascade' }),
		activityId: uuid('activity_id').references(() => activities.id, { onDelete: 'cascade' }),
		period: goalPeriodEnum('period').notNull(),
		goalType: goalTypeEnum('goal_type').notNull().default('TARGET'),
		targetMinutes: integer('target_minutes').notNull(),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
	},
	(t) => [
		check('goals_target_positive_chk', sql`${t.targetMinutes} > 0`),
		check(
			'goals_single_scope_chk',
			sql`NOT (${t.categoryId} IS NOT NULL AND ${t.activityId} IS NOT NULL)`
		),
		index('goals_user_id_idx').on(t.userId)
	]
);

export const routines = pgTable(
	'routines',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		userId: uuid('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		activityId: uuid('activity_id').references(() => activities.id, { onDelete: 'set null' }),
		name: text('name').notNull(),
		description: text('description'),
		sessionGroup: text('session_group').notNull(),
		estimatedMinutes: integer('estimated_minutes').notNull().default(5),
		recurrenceType: recurrenceTypeEnum('recurrence_type').notNull().default('DAYS_INTERVAL'),
		frequencyDays: integer('frequency_days'),
		targetDaysOfWeek: smallint('target_days_of_week').array(),
		lastCompletedAt: timestamp('last_completed_at', { withTimezone: true }),
		lastCompletedDate: date('last_completed_date', { mode: 'string' }),
		archivedAt: timestamp('archived_at', { withTimezone: true }),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
	},
	(t) => [
		check('routines_estimated_positive_chk', sql`${t.estimatedMinutes} > 0`),
		check(
			'routines_frequency_positive_chk',
			sql`${t.frequencyDays} IS NULL OR ${t.frequencyDays} > 0`
		),
		index('routines_user_group_idx').on(t.userId, t.sessionGroup)
	]
);

export const routineChecklistItems = pgTable(
	'routine_checklist_items',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		routineId: uuid('routine_id')
			.notNull()
			.references(() => routines.id, { onDelete: 'cascade' }),
		label: text('label').notNull(),
		sortOrder: integer('sort_order').notNull().default(0)
	},
	(t) => [index('routine_checklist_routine_order_idx').on(t.routineId, t.sortOrder)]
);

export const routineCompletions = pgTable(
	'routine_completions',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		userId: uuid('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		routineId: uuid('routine_id')
			.notNull()
			.references(() => routines.id, { onDelete: 'cascade' }),
		completedAt: timestamp('completed_at', { withTimezone: true }).notNull().defaultNow(),
		completedDate: date('completed_date', { mode: 'string' }).notNull(),
		actualDurationSeconds: integer('actual_duration_seconds'),
		onTime: boolean('on_time').notNull().default(true),
		notes: text('notes'),
		linkedActivitySessionId: uuid('linked_activity_session_id').references(
			() => activitySessions.id,
			{ onDelete: 'set null' }
		)
	},
	(t) => [
		index('routine_completions_user_date_idx').on(t.userId, t.completedDate),
		index('routine_completions_routine_completed_idx').on(t.routineId, t.completedAt)
	]
);

export const dailyPlanItems = pgTable(
	'daily_plan_items',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		userId: uuid('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		activityId: uuid('activity_id').references(() => activities.id, { onDelete: 'set null' }),
		date: date('date', { mode: 'string' }).notNull(),
		title: text('title').notNull(),
		itemType: dailyPlanTypeEnum('item_type').notNull().default('EVENT'),
		plannedMinutes: integer('planned_minutes'),
		startTime: text('start_time'),
		completed: boolean('completed').notNull().default(false),
		sortOrder: integer('sort_order').notNull().default(0),
		notes: text('notes'),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
	},
	(t) => [
		check(
			'daily_plan_items_planned_positive_chk',
			sql`${t.plannedMinutes} IS NULL OR ${t.plannedMinutes} > 0`
		),
		index('daily_plan_items_user_date_order_idx').on(t.userId, t.date, t.sortOrder)
	]
);

// --- Drizzle Relations ---

export const usersRelations = relations(users, ({ many }) => ({
	authSessions: many(authSessions),
	categories: many(categories),
	activities: many(activities),
	activitySessions: many(activitySessions),
	goals: many(goals),
	routines: many(routines),
	routineCompletions: many(routineCompletions),
	dailyPlanItems: many(dailyPlanItems)
}));

export const authSessionsRelations = relations(authSessions, ({ one }) => ({
	user: one(users, { fields: [authSessions.userId], references: [users.id] })
}));

export const categoriesRelations = relations(categories, ({ one, many }) => ({
	user: one(users, { fields: [categories.userId], references: [users.id] }),
	activities: many(activities),
	goals: many(goals)
}));

export const activitiesRelations = relations(activities, ({ one, many }) => ({
	user: one(users, { fields: [activities.userId], references: [users.id] }),
	category: one(categories, { fields: [activities.categoryId], references: [categories.id] }),
	sessions: many(activitySessions),
	goals: many(goals),
	routines: many(routines),
	dailyPlanItems: many(dailyPlanItems)
}));

export const activitySessionsRelations = relations(activitySessions, ({ one }) => ({
	user: one(users, { fields: [activitySessions.userId], references: [users.id] }),
	activity: one(activities, { fields: [activitySessions.activityId], references: [activities.id] })
}));

export const goalsRelations = relations(goals, ({ one }) => ({
	user: one(users, { fields: [goals.userId], references: [users.id] }),
	category: one(categories, { fields: [goals.categoryId], references: [categories.id] }),
	activity: one(activities, { fields: [goals.activityId], references: [activities.id] })
}));

export const routinesRelations = relations(routines, ({ one, many }) => ({
	user: one(users, { fields: [routines.userId], references: [users.id] }),
	activity: one(activities, { fields: [routines.activityId], references: [activities.id] }),
	checklistItems: many(routineChecklistItems),
	completions: many(routineCompletions)
}));

export const routineChecklistItemsRelations = relations(routineChecklistItems, ({ one }) => ({
	routine: one(routines, {
		fields: [routineChecklistItems.routineId],
		references: [routines.id]
	})
}));

export const routineCompletionsRelations = relations(routineCompletions, ({ one }) => ({
	user: one(users, { fields: [routineCompletions.userId], references: [users.id] }),
	routine: one(routines, {
		fields: [routineCompletions.routineId],
		references: [routines.id]
	}),
	linkedActivitySession: one(activitySessions, {
		fields: [routineCompletions.linkedActivitySessionId],
		references: [activitySessions.id]
	})
}));

export const dailyPlanItemsRelations = relations(dailyPlanItems, ({ one }) => ({
	user: one(users, { fields: [dailyPlanItems.userId], references: [users.id] }),
	activity: one(activities, {
		fields: [dailyPlanItems.activityId],
		references: [activities.id]
	})
}));

// --- Inferred Types ---

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type AuthSession = typeof authSessions.$inferSelect;
export type Category = typeof categories.$inferSelect;
export type NewCategory = typeof categories.$inferInsert;
export type Activity = typeof activities.$inferSelect;
export type NewActivity = typeof activities.$inferInsert;
export type ActivitySession = typeof activitySessions.$inferSelect;
export type NewActivitySession = typeof activitySessions.$inferInsert;
export type Goal = typeof goals.$inferSelect;
export type NewGoal = typeof goals.$inferInsert;
export type GoalPeriod = (typeof goalPeriodEnum.enumValues)[number];
export type GoalType = (typeof goalTypeEnum.enumValues)[number];
export type Routine = typeof routines.$inferSelect;
export type NewRoutine = typeof routines.$inferInsert;
export type RecurrenceType = (typeof recurrenceTypeEnum.enumValues)[number];
export type RoutineChecklistItem = typeof routineChecklistItems.$inferSelect;
export type RoutineCompletion = typeof routineCompletions.$inferSelect;
export type DailyPlanItem = typeof dailyPlanItems.$inferSelect;
export type NewDailyPlanItem = typeof dailyPlanItems.$inferInsert;
export type DailyPlanType = (typeof dailyPlanTypeEnum.enumValues)[number];
