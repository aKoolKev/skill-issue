import { building } from '$app/environment';
import { env } from '$env/dynamic/private';
import { neon } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-http';
import * as schema from './schema';

// Required at runtime. `npm run build` (and CI) imports this file without a
// database, so it gets a placeholder that's never queried.
if (!env.DATABASE_URL && !building) {
	throw new Error(
		'DATABASE_URL is not set. Copy .env.example to .env and fill it in (README → Start a new app).'
	);
}
const url = env.DATABASE_URL || 'postgresql://build:build@localhost/build';

export const db = drizzle(neon(url), { schema, casing: 'snake_case' });
