import { drizzle } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
	throw new Error('DATABASE_URL environment variable is not set');
}

const migrationClient = postgres(connectionString, { max: 1 });

try {
	console.log('Running Drizzle PostgreSQL migrations...');
	await migrate(drizzle(migrationClient), { migrationsFolder: './drizzle' });
	console.log('Migrations applied successfully.');
} finally {
	await migrationClient.end();
}
