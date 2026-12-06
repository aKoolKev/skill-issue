import { and, eq, ne } from 'drizzle-orm';
import { db } from './db';
import { profiles } from './db/schema';

/** @typedef {typeof profiles.$inferSelect} Profile */

/**
 * The user's profile, made on their first visit. Every signed-in request calls this
 * (hooks.server.js), so the usual case is one query.
 *
 * @param {{ id: string }} user
 * @returns {Promise<Profile>}
 */
export async function ensureProfile(user) {
	const [found] = await db.select().from(profiles).where(eq(profiles.userId, user.id));
	if (found) return found;
	// Skips a row that already exists, so two first requests at once are fine
	await db.insert(profiles).values({ userId: user.id }).onConflictDoNothing();
	const [created] = await db.select().from(profiles).where(eq(profiles.userId, user.id));
	if (!created) throw new Error('Could not set up the profile');
	return created;
}

// Short enough to read in a list, long enough to be unique among users
const USERNAME = /^[a-z0-9_-]{3,30}$/;

/**
 * A username from the browser, ready to save: trimmed, a leading @ dropped, lowercase.
 * { error } if it isn't 3–30 lowercase letters, numbers, - or _.
 *
 * @param {string} value
 * @returns {{ username: string } | { error: string }}
 */
export function cleanUsername(value) {
	const username = value.trim().replace(/^@/, '').toLowerCase();
	if (!username) return { error: 'Username is required' };
	if (!USERNAME.test(username)) {
		return { error: 'Use 3–30 lowercase letters, numbers, - or _' };
	}
	return { username };
}

/**
 * Checks a username before an account exists (the sign-up form), so a bad or taken one is caught
 * before the account is made.
 *
 * @param {string} value as typed
 * @returns {Promise<{ username: string } | { error: string }>}
 */
export async function checkNewUsername(value) {
	const cleaned = cleanUsername(value);
	if ('error' in cleaned) return cleaned;
	const [taken] = await db
		.select({ userId: profiles.userId })
		.from(profiles)
		.where(eq(profiles.username, cleaned.username));
	return taken ? { error: 'That username is taken' } : cleaned;
}

/**
 * Saves the user's username, if no one else has it.
 *
 * @param {string} userId the signed-in user (locals.user.id), never from the browser
 * @param {string} value
 * @returns {Promise<{ username: string } | { error: string }>}
 */
export async function setUsername(userId, value) {
	const cleaned = cleanUsername(value);
	if ('error' in cleaned) return cleaned;

	// The unique index is the real guard; this check gives a clear message in the usual case
	const [taken] = await db
		.select({ userId: profiles.userId })
		.from(profiles)
		.where(and(eq(profiles.username, cleaned.username), ne(profiles.userId, userId)));
	if (taken) return { error: 'That username is taken' };

	try {
		await db
			.update(profiles)
			.set({ username: cleaned.username })
			.where(eq(profiles.userId, userId));
	} catch (e) {
		// Someone took it between the check and the save (23505 = unique violation). Drizzle
		// wraps the database's error, so its code is on .cause.
		const err = /** @type {{ code?: string, cause?: { code?: string } }} */ (e);
		if ((err?.cause?.code ?? err?.code) === '23505') return { error: 'That username is taken' };
		throw e;
	}
	return cleaned;
}

/**
 * Links the user's chess account (a player key: "name", or "name@lichess"), or unlinks it with
 * null. /api/me and sign-up check the key's shape first (PLAYER_KEY).
 *
 * @param {string} userId the signed-in user (locals.user.id), never from the browser
 * @param {string | null} key
 */
export async function setChessUsername(userId, key) {
	await db.update(profiles).set({ chessUsername: key }).where(eq(profiles.userId, userId));
}
