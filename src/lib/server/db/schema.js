import {
	boolean,
	date,
	integer,
	jsonb,
	pgTable,
	primaryKey,
	text,
	timestamp,
	uuid
} from 'drizzle-orm/pg-core';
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
	// Which player is "me": a chess.com username, or a Lichess one ending in @lichess ($lib/source).
	// Opening the app goes to their Today page.
	chessUsername: text('chess_username'),
	// Can open /admin (usage, traffic, the stack's health). Switched on by hand in the database,
	// so no email address has to live in the code
	isAdmin: boolean('is_admin').notNull().default(false),
	createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
});

// What the browser saves about each chess.com player they study, copied to the account so it
// survives clearing the browser and follows them to other devices ($lib/sync.ts). One row per
// kind of data: blunders (cards + games checked), progress (cards), lines (opening practice),
// streak, since (first visit). Merged with the browser's copy on load ($lib/merge.ts).
export const playerData = pgTable(
	'player_data',
	{
		userId: uuid('user_id')
			.notNull()
			.references(() => authUser.id, { onDelete: 'cascade' }),
		// The chess.com username, lowercase
		player: text('player').notNull(),
		kind: text('kind').notNull(),
		data: jsonb('data').notNull(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
	},
	(table) => [primaryKey({ columns: [table.userId, table.player, table.kind] })]
);

// Page views, counted per page per day for /admin. Deliberately not tied to anyone: no user id,
// no IP address, no cookie. The page is its route id ("/u/[username]/today"), never the real
// path, so no username is stored either ($lib/server/traffic.js).
export const traffic = pgTable(
	'traffic',
	{
		day: date('day').notNull(),
		route: text('route').notNull(),
		// Every page shown
		views: integer('views').notNull().default(0),
		// The first page of a visit (a new tab or window)
		visits: integer('visits').notNull().default(0),
		// Views by someone signed in
		signedIn: integer('signed_in').notNull().default(0)
	},
	(table) => [primaryKey({ columns: [table.day, table.route] })]
);
