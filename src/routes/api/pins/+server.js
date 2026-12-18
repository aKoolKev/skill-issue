import { error, json } from '@sveltejs/kit';
import { and, eq } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { playerData } from '$lib/server/db/schema';
import { readJson } from '$lib/server/body';
import { isPins } from '$lib/pins';

// The signed-in user's pins ($lib/pins.svelte.ts): GET them, PUT them whole. Like the Notebook,
// they belong to the account, so they're one player_data row with an empty player.
const PLAYER = '';
const KIND = 'pins';
const MAX_BYTES = 50_000;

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
	return json(row?.data ?? null);
}

/** @type {import('./$types').RequestHandler} */
export async function PUT({ locals, request }) {
	const id = userId(locals);
	const { pins } = await readJson(request, MAX_BYTES);
	if (!isPins(pins)) error(400, 'Send your pins');
	await db
		.insert(playerData)
		.values({ userId: id, player: PLAYER, kind: KIND, data: pins })
		.onConflictDoUpdate({
			target: [playerData.userId, playerData.player, playerData.kind],
			set: { data: pins, updatedAt: new Date() }
		});
	return new Response(null, { status: 204 });
}
