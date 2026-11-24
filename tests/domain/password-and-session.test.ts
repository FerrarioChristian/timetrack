import { describe, expect, test } from 'bun:test';
import { hashPassword, verifyPassword } from '../../src/lib/server/auth/password.js';
import { generateSessionToken, hashSessionToken } from '../../src/lib/server/auth/session.js';

describe('Auth cryptography utilities', () => {
	test('hashPassword produces unique salted scrypt hashes and verifies accurately', async () => {
		const h1 = await hashPassword('supersecret123');
		const h2 = await hashPassword('supersecret123');

		expect(h1).not.toBe(h2);
		expect(h1.startsWith('scrypt$')).toBe(true);
		expect(await verifyPassword('supersecret123', h1)).toBe(true);
		expect(await verifyPassword('wrongpassword', h1)).toBe(false);
		expect(await verifyPassword('supersecret123', 'invalid-format')).toBe(false);
	});

	test('session tokens are unique high-entropy and deterministically SHA-256 hashed', () => {
		const t1 = generateSessionToken();
		const t2 = generateSessionToken();
		expect(t1).not.toBe(t2);
		expect(t1.length).toBeGreaterThanOrEqual(40);
		expect(hashSessionToken(t1)).toBe(hashSessionToken(t1));
		expect(hashSessionToken(t1)).toHaveLength(64);
	});
});
