import { pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { authUser } from './authUser';

// The app's own tables. Neon Auth owns the neon_auth schema (users, sessions); every table here
// keys off authUser.id and is deleted with the user (on delete cascade).
// After editing: npm run db:generate, review the SQL in drizzle/, then npm run db:migrate.

// One row per user, made on their first visit (ensureProfile in $lib/server/profiles.js).
// Add the app's own per-user settings here.
export const profiles = pgTable('profiles', {
	userId: uuid('user_id')
		.primaryKey()
		.references(() => authUser.id, { onDelete: 'cascade' }),
	// A theme id from $lib/themes.js (Skeleton or custom), or null for the default.
	theme: text('theme'),
	// How other people find or mention you: lowercase letters, numbers, - and _
	// (cleanUsername in profiles.js). Unique; null until you pick one.
	username: text('username').unique(),
	createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
});
