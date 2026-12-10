import { describe, expect, it } from 'bun:test';
import { InMemoryTransport, type JSONRPCMessage } from '@modelcontextprotocol/server';
import { and, eq } from 'drizzle-orm';
import { db } from '#lib/server/db/index.js';
import { activitySessions, dailyPlanItems, routines, users } from '#lib/server/db/schema.js';
import { listActivitiesWithSummary } from '#lib/server/services/activity.service.js';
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

describe('TimeTrack MCP mutation tools', () => {
	it('blocks start_timer and plan_tomorrow_item for read-only tokens', async () => {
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
			const timerRes = await rpcCall(clientTransport, 1, 'tools/call', {
				name: 'start_timer',
				arguments: { kind: 'ACTIVITY', targetId: '00000000-0000-0000-0000-000000000000' }
			});
			const timerResult = timerRes.result as {
				isError?: boolean;
				content: Array<{ text: string }>;
			};
			expect(timerResult.isError).toBe(true);
			expect(timerResult.content[0]?.text).toContain('Forbidden');

			const planRes = await rpcCall(clientTransport, 2, 'tools/call', {
				name: 'plan_tomorrow_item',
				arguments: { itemType: 'EVENT', title: 'Should fail' }
			});
			const planResult = planRes.result as {
				isError?: boolean;
				content: Array<{ text: string }>;
			};
			expect(planResult.isError).toBe(true);
			expect(planResult.content[0]?.text).toContain('Forbidden');
		} finally {
			await clientTransport.close();
			await server.close();
		}
	});

	it('plans and reschedules a tomorrow item, and starts/stops a timer for @demo', async () => {
		const demoUser = await getDemoUser();
		const auth: ValidatedApiToken = {
			tokenId: 'test-full-token',
			user: demoUser,
			scopes: ['read', 'timer', 'plan']
		};

		const server = createTimeTrackMcpServer(() => auth);
		const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
		await server.connect(serverTransport);
		await clientTransport.start();

		let createdPlanId: string | null = null;
		let createdSessionId: string | null = null;
		let createdPlanSessionId: string | null = null;

		try {
			// 1. Plan an EVENT for tomorrow, reschedule it, then start/stop a PLAN_ITEM timer on it
			const planRes = await rpcCall(clientTransport, 1, 'tools/call', {
				name: 'plan_tomorrow_item',
				arguments: {
					itemType: 'EVENT',
					title: 'MCP Test Event',
					startTime: '15:00',
					plannedMinutes: 30
				}
			});
			const planResult = planRes.result as {
				isError?: boolean;
				structuredContent: { id: string; date: string; itemType: string };
			};
			expect(planResult.isError).toBeUndefined();
			createdPlanId = planResult.structuredContent.id;
			expect(planResult.structuredContent.itemType).toBe('EVENT');

			const reschedRes = await rpcCall(clientTransport, 2, 'tools/call', {
				name: 'reschedule_item',
				arguments: {
					kind: 'PLAN_ITEM',
					id: createdPlanId,
					startTime: '16:30'
				}
			});
			const reschedResult = reschedRes.result as {
				isError?: boolean;
				structuredContent: {
					previousTime?: string;
					newTime?: string;
				};
			};
			expect(reschedResult.isError).toBeUndefined();
			expect(reschedResult.structuredContent.previousTime).toBe('15:00');
			expect(reschedResult.structuredContent.newTime).toBe('16:30');

			const startPlanRes = await rpcCall(clientTransport, 3, 'tools/call', {
				name: 'start_timer',
				arguments: { kind: 'PLAN_ITEM', targetId: createdPlanId }
			});
			const startPlanResult = startPlanRes.result as {
				isError?: boolean;
				structuredContent: { sessionId?: string };
			};
			expect(startPlanResult.isError).toBeUndefined();
			createdPlanSessionId = startPlanResult.structuredContent.sessionId ?? null;

			const stopPlanRes = await rpcCall(clientTransport, 4, 'tools/call', {
				name: 'stop_timer',
				arguments: { kind: 'PLAN_ITEM', targetId: createdPlanId }
			});
			const stopPlanResult = stopPlanRes.result as {
				isError?: boolean;
				structuredContent: { sessionId?: string };
			};
			expect(stopPlanResult.isError).toBeUndefined();
			expect(stopPlanResult.structuredContent.sessionId).toBe(createdPlanSessionId ?? undefined);

			// 2. Start & stop timer on an inactive @demo activity
			const activities = await listActivitiesWithSummary(demoUser.id, demoUser.timezone);
			const inactive = activities.find(
				(a) => a.activeSessionStartAt === null && a.archivedAt === null
			);
			if (inactive) {
				const startRes = await rpcCall(clientTransport, 5, 'tools/call', {
					name: 'start_timer',
					arguments: { kind: 'ACTIVITY', targetId: inactive.id }
				});
				const startResult = startRes.result as {
					isError?: boolean;
					structuredContent: { sessionId?: string; targetId: string };
				};
				expect(startResult.isError).toBeUndefined();
				createdSessionId = startResult.structuredContent.sessionId ?? null;

				const stopRes = await rpcCall(clientTransport, 6, 'tools/call', {
					name: 'stop_timer',
					arguments: { kind: 'ACTIVITY', targetId: inactive.id, notes: 'MCP test session' }
				});
				const stopResult = stopRes.result as {
					isError?: boolean;
					structuredContent: { sessionId?: string };
				};
				expect(stopResult.isError).toBeUndefined();
				expect(stopResult.structuredContent.sessionId).toBe(createdSessionId ?? undefined);
			}

			// 3. Start -> pause -> discard a ROUTINE timer on @demo (non-destructive)
			const [demoRoutine] = await db
				.select({ id: routines.id })
				.from(routines)
				.where(eq(routines.userId, demoUser.id))
				.limit(1);
			if (demoRoutine) {
				const startRt = await rpcCall(clientTransport, 7, 'tools/call', {
					name: 'start_timer',
					arguments: { kind: 'ROUTINE', targetId: demoRoutine.id, mode: 'stopwatch' }
				});
				expect((startRt.result as { isError?: boolean }).isError).toBeUndefined();

				const pauseRt = await rpcCall(clientTransport, 8, 'tools/call', {
					name: 'stop_timer',
					arguments: { kind: 'ROUTINE', targetId: demoRoutine.id, routineAction: 'pause' }
				});
				expect((pauseRt.result as { isError?: boolean }).isError).toBeUndefined();

				const discardRt = await rpcCall(clientTransport, 9, 'tools/call', {
					name: 'stop_timer',
					arguments: { kind: 'ROUTINE', targetId: demoRoutine.id, routineAction: 'discard' }
				});
				expect((discardRt.result as { isError?: boolean }).isError).toBeUndefined();
			}
		} finally {
			if (createdPlanSessionId) {
				await db
					.delete(activitySessions)
					.where(
						and(
							eq(activitySessions.id, createdPlanSessionId),
							eq(activitySessions.userId, demoUser.id)
						)
					);
			}
			if (createdPlanId) {
				await db
					.delete(dailyPlanItems)
					.where(and(eq(dailyPlanItems.id, createdPlanId), eq(dailyPlanItems.userId, demoUser.id)));
			}
			if (createdSessionId) {
				await db
					.delete(activitySessions)
					.where(
						and(eq(activitySessions.id, createdSessionId), eq(activitySessions.userId, demoUser.id))
					);
			}
			await clientTransport.close();
			await server.close();
		}
	});
});
