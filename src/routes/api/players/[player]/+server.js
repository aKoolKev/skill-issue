import { error, json } from '@sveltejs/kit';
import { and, eq } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { playerData } from '$lib/server/db/schema';
import { readJson } from '$lib/server/body';
import { PLAYER_KEY } from '$lib/source';

// What the account keeps about one chess.com player ($lib/sync.ts): GET all of it, PUT one kind.
// Signed in only, and always the signed-in user's own rows. Saving is only for the chess account
// they've linked (the app only shows that one), so no one can fill the database with made-up
// players: at most one player's kinds per user.

const KINDS = new Set([
	'blunders',
	'progress',
	'lines',
	'streak',
	'since',
	'xp',
	'quests',
	'trophies',
	'rematches'
]);
// Hundreds of cards fit in well under this; it stops one runaway save filling the database
const MAX_BYTES = 2_000_000;

/** @param {import('@sveltejs/kit').RequestEvent} event */
function owner({ locals, params }) {
	if (!locals.user) error(401, 'Sign in first');
	const player = (params.player ?? '').toLowerCase();
	if (!PLAYER_KEY.test(player)) error(400, 'Not a chess.com or Lichess username');
	return { userId: locals.user.id, player };
}

/** @type {import('./$types').RequestHandler} */
export async function GET(event) {
	const { userId, player } = owner(event);
	const rows = await db
		.select({ kind: playerData.kind, data: playerData.data })
		.from(playerData)
		.where(and(eq(playerData.userId, userId), eq(playerData.player, player)));
	return json(Object.fromEntries(rows.map((row) => [row.kind, row.data])));
}

/** @type {import('./$types').RequestHandler} */
export async function PUT(event) {
	const { userId, player } = owner(event);
	if (player !== event.locals.profile?.chessUsername) {
		error(403, 'You can only save progress for your linked chess account');
	}
	const { kind, data } = await readJson(event.request, MAX_BYTES);
	if (!KINDS.has(kind)) error(400, 'Unknown kind of data');
	if (data === undefined || data === null) error(400, 'Nothing to save');
	if (JSON.stringify(data).length > MAX_BYTES) error(413, 'Too much to save');
	await db
		.insert(playerData)
		.values({ userId, player, kind, data })
		.onConflictDoUpdate({
			target: [playerData.userId, playerData.player, playerData.kind],
			set: { data, updatedAt: new Date() }
		});
	return new Response(null, { status: 204 });
}
