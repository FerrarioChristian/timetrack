import { describe, expect, it } from 'bun:test';
import { eq } from 'drizzle-orm';
import { db } from '#lib/server/db/index.js';
import { apiTokens, users } from '#lib/server/db/schema.js';
import { createApiToken } from '#lib/server/services/api-token.service.js';
import { DEMO_USERNAME } from '#lib/server/services/demo-seeder.service.js';
import { handleMcpHttpRequest } from '../../mcp/http.js';

async function getDemoUserId(): Promise<string> {
	const [demo] = await db
		.select({ id: users.id })
		.from(users)
		.where(eq(users.username, DEMO_USERNAME))
		.limit(1);
	if (!demo) {
		throw new Error(`@${DEMO_USERNAME} user is required for MCP HTTP tests`);
	}
	return demo.id;
}

describe('TimeTrack MCP Streamable HTTP handler', () => {
	it('returns 200 on GET /health and 401 when Bearer token is missing', async () => {
		const healthRes = await handleMcpHttpRequest(new Request('http://127.0.0.1:3001/health'));
		expect(healthRes.status).toBe(200);
		expect(await healthRes.json()).toEqual({ ok: true, service: 'timetrack-mcp' });

		const unauthRes = await handleMcpHttpRequest(
			new Request('http://127.0.0.1:3001/mcp', {
				method: 'POST',
				headers: {
					host: '127.0.0.1:3001',
					'content-type': 'application/json',
					accept: 'application/json, text/event-stream'
				},
				body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' })
			})
		);
		expect(unauthRes.status).toBe(401);
		expect(unauthRes.headers.get('www-authenticate')).toContain('Bearer');
	});

	it('rejects requests with a disallowed Host header (DNS rebinding guard)', async () => {
		const res = await handleMcpHttpRequest(
			new Request('http://127.0.0.1:3001/mcp', {
				method: 'POST',
				headers: {
					host: 'evil.attacker.example:3001',
					'content-type': 'application/json'
				},
				body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' })
			})
		);
		expect(res.status).toBe(403);
	});

	it('serves tools/list over Streamable HTTP with a valid @demo Bearer token', async () => {
		const demoUserId = await getDemoUserId();
		const created = await createApiToken({
			userId: demoUserId,
			name: 'HTTP Test Token',
			scopes: ['read']
		});

		try {
			const res = await handleMcpHttpRequest(
				new Request('http://127.0.0.1:3001/mcp', {
					method: 'POST',
					headers: {
						host: '127.0.0.1:3001',
						'content-type': 'application/json',
						accept: 'application/json, text/event-stream',
						authorization: `Bearer ${created.token}`
					},
					body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' })
				})
			);

			expect(res.status).toBe(200);
			const text = await res.text();
			expect(text).toContain('get_today_agenda');
			expect(text).toContain('start_timer');
		} finally {
			await db.delete(apiTokens).where(eq(apiTokens.id, created.id));
		}
	});
});
