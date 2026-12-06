import { pgSchema, text, uuid } from 'drizzle-orm/pg-core';

// Owned by Neon Auth. Declared so tables can reference it (schema.js) and pages can show other
// users' names. Kept out of schema.js's exports: drizzle-kit would try to create it.
export const authUser = pgSchema('neon_auth').table('user', {
	id: uuid('id').primaryKey(),
	name: text('name').notNull(),
	email: text('email').notNull()
});
