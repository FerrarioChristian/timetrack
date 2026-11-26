import { createHash, randomBytes } from 'node:crypto';
import type { Cookies } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import { db } from '#lib/server/db/index.js';
import { authSessions, users } from '#lib/server/db/schema.js';

export const SESSION_COOKIE_NAME = 'tt_session';
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 30; // 30 days
const SESSION_RENEW_THRESHOLD_MS = 1000 * 60 * 60 * 24 * 15; // 15 days

export interface SessionUser {
	id: string;
	username: string;
	timezone: string;
	wakeTime: string;
	bedTime: string;
	sleepTargetMinutes: number;
}

export interface SessionValidationResult {
	session: { id: string; expiresAt: Date; renewed: boolean } | null;
	user: SessionUser | null;
}

export function generateSessionToken(): string {
	return randomBytes(32).toString('base64url');
}

export function hashSessionToken(token: string): string {
	return createHash('sha256').update(token).digest('hex');
}

export async function createSession(
	userId: string
): Promise<{ token: string; sessionId: string; expiresAt: Date }> {
	const token = generateSessionToken();
	const sessionId = hashSessionToken(token);
	const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

	await db.insert(authSessions).values({
		id: sessionId,
		userId,
		expiresAt
	});

	return { token, sessionId, expiresAt };
}

export async function validateSessionToken(token: string): Promise<SessionValidationResult> {
	const sessionId = hashSessionToken(token);
	const rows = await db
		.select({
			sessionId: authSessions.id,
			expiresAt: authSessions.expiresAt,
			userId: users.id,
			username: users.username,
			timezone: users.timezone,
			wakeTime: users.wakeTime,
			bedTime: users.bedTime,
			sleepTargetMinutes: users.sleepTargetMinutes
		})
		.from(authSessions)
		.innerJoin(users, eq(authSessions.userId, users.id))
		.where(eq(authSessions.id, sessionId))
		.limit(1);

	const row = rows[0];
	if (!row) {
		return { session: null, user: null };
	}

	const now = Date.now();
	if (now >= row.expiresAt.getTime()) {
		await db.delete(authSessions).where(eq(authSessions.id, sessionId));
		return { session: null, user: null };
	}

	let expiresAt = row.expiresAt;
	let renewed = false;
	if (now >= row.expiresAt.getTime() - SESSION_RENEW_THRESHOLD_MS) {
		expiresAt = new Date(now + SESSION_TTL_MS);
		renewed = true;
		await db.update(authSessions).set({ expiresAt }).where(eq(authSessions.id, sessionId));
	}

	return {
		session: { id: row.sessionId, expiresAt, renewed },
		user: {
			id: row.userId,
			username: row.username,
			timezone: row.timezone,
			wakeTime: row.wakeTime,
			bedTime: row.bedTime,
			sleepTargetMinutes: row.sleepTargetMinutes
		}
	};
}

export async function invalidateSession(sessionId: string): Promise<void> {
	await db.delete(authSessions).where(eq(authSessions.id, sessionId));
}

export async function invalidateAllUserSessions(userId: string): Promise<void> {
	await db.delete(authSessions).where(eq(authSessions.userId, userId));
}

export function setSessionCookie(cookies: Cookies, token: string, expiresAt: Date): void {
	const isHttps = (process.env.ORIGIN ?? '').startsWith('https://');
	cookies.set(SESSION_COOKIE_NAME, token, {
		httpOnly: true,
		sameSite: 'lax',
		secure: isHttps,
		expires: expiresAt,
		path: '/'
	});
}

export function deleteSessionCookie(cookies: Cookies): void {
	cookies.delete(SESSION_COOKIE_NAME, { path: '/' });
}
