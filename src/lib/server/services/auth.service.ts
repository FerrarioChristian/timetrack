import { eq } from 'drizzle-orm';
import { db } from '#lib/server/db/index.js';
import { users, type User } from '#lib/server/db/schema.js';
import { hashPassword, verifyPassword } from '#lib/server/auth/password.js';

export async function findUserByUsername(username: string): Promise<User | null> {
	const normalized = username.trim().toLowerCase();
	const rows = await db.select().from(users).where(eq(users.username, normalized)).limit(1);
	return rows[0] ?? null;
}

export async function registerUser(input: {
	username: string;
	password: string;
	timezone?: string;
}): Promise<{ ok: true; user: User } | { ok: false; error: 'USERNAME_TAKEN' }> {
	const normalized = input.username.trim().toLowerCase();
	const existing = await findUserByUsername(normalized);
	if (existing) {
		return { ok: false, error: 'USERNAME_TAKEN' };
	}

	const passwordHash = await hashPassword(input.password);
	const [created] = await db
		.insert(users)
		.values({
			username: normalized,
			passwordHash,
			timezone: input.timezone?.trim() || 'Europe/Rome'
		})
		.returning();

	return { ok: true, user: created };
}

export async function authenticateUser(
	username: string,
	password: string
): Promise<User | null> {
	const user = await findUserByUsername(username);
	if (!user) return null;

	const valid = await verifyPassword(password, user.passwordHash);
	return valid ? user : null;
}
