import { error, json } from '@sveltejs/kit';
import { and, eq } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { playerData } from '$lib/server/db/schema';
import { readJson } from '$lib/server/body';

// The signed-in user's Notebook ($lib/notebook.svelte.ts): GET it, PUT the whole list. It belongs
// to the account, not to a chess player, so it's one player_data row with an empty player.
const PLAYER = '';
const KIND = 'notebook';
const MAX_BYTES = 2_000_000;

/** @param {App.Locals} locals */
function userId(locals) {
	if (!locals.user) error(401, 'Sign in first');
	return locals.user.id;
}

/** @type {import('./$types').RequestHandler} */
export async function GET({ locals }) {
	const [row] = await db
		.select({ data: playerData.data })
		.from(playerData)
		.where(
			and(
				eq(playerData.userId, userId(locals)),
				eq(playerData.player, PLAYER),
				eq(playerData.kind, KIND)
			)
		);
	return json(row?.data ?? []);
}

/** @type {import('./$types').RequestHandler} */
export async function PUT({ locals, request }) {
	const id = userId(locals);
	const { studies } = await readJson(request, MAX_BYTES);
	if (!Array.isArray(studies)) error(400, 'Send the list of studies');
	await db
		.insert(playerData)
		.values({ userId: id, player: PLAYER, kind: KIND, data: studies })
		.onConflictDoUpdate({
			target: [playerData.userId, playerData.player, playerData.kind],
			set: { data: studies, updatedAt: new Date() }
		});
	return new Response(null, { status: 204 });
}
