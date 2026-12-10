import { eq } from 'drizzle-orm';
import { db } from '#lib/server/db/index.js';
import { users } from '#lib/server/db/schema.js';
import { createApiToken } from '#lib/server/services/api-token.service.js';
import { DEMO_USERNAME } from '#lib/server/services/demo-seeder.service.js';

const tokenName = process.argv[2]?.trim() || 'MCP Demo Read Token';

const [demoUser] = await db
	.select({ id: users.id, username: users.username })
	.from(users)
	.where(eq(users.username, DEMO_USERNAME))
	.limit(1);

if (!demoUser) {
	console.error(
		`User "@${DEMO_USERNAME}" not found in DB. Log in once as @${DEMO_USERNAME} or run db:seed first.`
	);
	process.exit(1);
}

const created = await createApiToken({
	userId: demoUser.id,
	name: tokenName,
	scopes: ['read']
});

console.log(`Created read-only token for @${demoUser.username}:`);
console.log(`  id:     ${created.id}`);
console.log(`  name:   ${created.name}`);
console.log(`  scopes: ${created.scopes.join(', ')}`);
console.log(`  token:  ${created.token}`);
console.log('');
console.log('Save this token now (it will not be shown again).');
process.exit(0);
