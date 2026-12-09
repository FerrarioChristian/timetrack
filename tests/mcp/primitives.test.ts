import { describe, expect, it } from 'bun:test';
import { InMemoryTransport, type JSONRPCMessage } from '@modelcontextprotocol/server';
import { eq } from 'drizzle-orm';
import { db } from '#lib/server/db/index.js';
import { users } from '#lib/server/db/schema.js';
import { DEMO_USERNAME } from '#lib/server/services/demo-seeder.service.js';
import type { ValidatedApiToken } from '#lib/server/services/api-token.service.js';
import { createTimeTrackMcpServer } from '../../mcp/server.js';

async function rpcCall(
	clientTransport: InMemoryTransport,
	id: number,
	method: string,
	params?: Record<string, unknown>
): Promise<Record<string, unknown>> {
	return new Promise((resolve, reject) => {
		const prevOnMessage = clientTransport.onmessage;
		clientTransport.onmessage = (msg: JSONRPCMessage) => {
			if ('id' in msg && msg.id === id) {
				clientTransport.onmessage = prevOnMessage;
				resolve(msg as unknown as Record<string, unknown>);
			}
		};
		clientTransport.onerror = (err) => reject(err);
		clientTransport
			.send({
				jsonrpc: '2.0',
				id,
				method,
				...(params ? { params } : {})
			} as JSONRPCMessage)
			.catch(reject);
	});
}

async function getDemoUser() {
	const [demo] = await db
		.select({
			id: users.id,
			username: users.username,
			timezone: users.timezone,
			wakeTime: users.wakeTime,
			bedTime: users.bedTime,
			sleepTargetMinutes: users.sleepTargetMinutes
		})
		.from(users)
		.where(eq(users.username, DEMO_USERNAME))
		.limit(1);
	if (!demo) {
		throw new Error(`@${DEMO_USERNAME} user is required for MCP tests`);
	}
	return demo;
}

describe('TimeTrack MCP resources and prompts', () => {
	it('lists and reads static + template resources for @demo', async () => {
		const demoUser = await getDemoUser();
		const auth: ValidatedApiToken = {
			tokenId: 'test-read-token',
			user: demoUser,
			scopes: ['read']
		};

		const server = createTimeTrackMcpServer(() => auth);
		const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
		await server.connect(serverTransport);
		await clientTransport.start();

		try {
			const listRes = await rpcCall(clientTransport, 1, 'resources/list');
			const resources = (listRes.result as { resources: Array<{ uri: string; name: string }> })
				.resources;
			expect(resources.some((r) => r.uri === 'timetrack://today/budget')).toBe(true);
			expect(resources.some((r) => r.uri === 'timetrack://tomorrow/plan')).toBe(true);

			const readBudgetRes = await rpcCall(clientTransport, 2, 'resources/read', {
				uri: 'timetrack://today/budget'
			});
			const budgetContents = (
				readBudgetRes.result as { contents: Array<{ uri: string; text: string }> }
			).contents;
			const parsedBudget = JSON.parse(budgetContents[0]!.text);
			expect(parsedBudget.activeDateStr).toMatch(/^\d{4}-\d{2}-\d{2}$/);
			expect(typeof parsedBudget.budget.wakingBudgetMinutes).toBe('number');

			const activityResource = resources.find((r) => r.uri.startsWith('timetrack://activity/'));
			if (activityResource) {
				const readActRes = await rpcCall(clientTransport, 3, 'resources/read', {
					uri: activityResource.uri
				});
				const actContents = (
					readActRes.result as { contents: Array<{ uri: string; text: string }> }
				).contents;
				const parsedAct = JSON.parse(actContents[0]!.text);
				expect(parsedAct.name).toBe(activityResource.name);
				expect(Array.isArray(parsedAct.openTodos)).toBe(true);
			}
		} finally {
			await clientTransport.close();
			await server.close();
		}
	});

	it('lists prompts, renders evening-planning, and autocompletes focus-session activity', async () => {
		const demoUser = await getDemoUser();
		const auth: ValidatedApiToken = {
			tokenId: 'test-read-token',
			user: demoUser,
			scopes: ['read']
		};

		const server = createTimeTrackMcpServer(() => auth);
		const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
		await server.connect(serverTransport);
		await clientTransport.start();

		try {
			const listRes = await rpcCall(clientTransport, 1, 'prompts/list');
			const prompts = (listRes.result as { prompts: Array<{ name: string }> }).prompts;
			expect(prompts.some((p) => p.name === 'evening-planning')).toBe(true);
			expect(prompts.some((p) => p.name === 'focus-session')).toBe(true);

			const getRes = await rpcCall(clientTransport, 2, 'prompts/get', {
				name: 'evening-planning',
				arguments: { constraint: 'free after 18:00' }
			});
			const messages = (
				getRes.result as { messages: Array<{ role: string; content: { text: string } }> }
			).messages;
			expect(messages[0]?.role).toBe('user');
			expect(messages[0]?.content.text).toContain('free after 18:00');
			expect(messages[0]?.content.text).toContain('get_tomorrow_plan');

			const completeRes = await rpcCall(clientTransport, 3, 'completion/complete', {
				ref: { type: 'ref/prompt', name: 'focus-session' },
				argument: { name: 'activity', value: '' }
			});
			const completion = (completeRes.result as { completion: { values: string[] } }).completion;
			expect(Array.isArray(completion.values)).toBe(true);
			expect(completion.values.length).toBeGreaterThan(0);
		} finally {
			await clientTransport.close();
			await server.close();
		}
	});
});
