import { error, json } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { profiles } from '$lib/server/db/schema';
import { readJson } from '$lib/server/body';
import { PLAYER_KEY } from '$lib/source';

/**
 * Marks which player (a chess.com username, or a Lichess one ending in @lichess) is the signed-in user ("This is me" on a player page), or clears
 * it with null. Opening the app then goes to that player's Today page (src/routes/+page.server.js).
 *
 * @type {import('./$types').RequestHandler}
 */
export async function PUT({ locals, request }) {
	if (!locals.user) error(401, 'Sign in first');
	const { chessUsername } = await readJson(request);
	const value = typeof chessUsername === 'string' ? chessUsername.trim().toLowerCase() : null;
	if (value !== null && !PLAYER_KEY.test(value)) error(400, 'Not a chess.com or Lichess username');
	await db
		.update(profiles)
		.set({ chessUsername: value })
		.where(eq(profiles.userId, locals.user.id));
	return json({ chessUsername: value });
}
