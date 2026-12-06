import { error, json } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { profiles } from '$lib/server/db/schema';
import { readJson } from '$lib/server/body';

// chess.com usernames: letters, numbers, - and _
const CHESS_USERNAME = /^[a-z0-9_-]{3,25}$/;

/**
 * Marks which chess.com player is the signed-in user ("This is me" on a player page), or clears
 * it with null. Opening the app then goes to that player's Today page (src/routes/+page.server.js).
 *
 * @type {import('./$types').RequestHandler}
 */
export async function PUT({ locals, request }) {
	if (!locals.user) error(401, 'Sign in first');
	const { chessUsername } = await readJson(request);
	const value = typeof chessUsername === 'string' ? chessUsername.trim().toLowerCase() : null;
	if (value !== null && !CHESS_USERNAME.test(value)) error(400, 'Not a chess.com username');
	await db
		.update(profiles)
		.set({ chessUsername: value })
		.where(eq(profiles.userId, locals.user.id));
	return json({ chessUsername: value });
}
