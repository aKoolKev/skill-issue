import { error } from '@sveltejs/kit';
import { readJson } from '$lib/server/body';
import { eq } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { profiles } from '$lib/server/db/schema';
import { isTheme } from '$lib/themes';

// Saves the header's theme pick (ThemePicker.svelte) to the signed-in user's profile.
/** @type {import('./$types').RequestHandler} */
export async function POST({ request, locals }) {
	if (!locals.profile) error(401, 'Sign in to save a theme');
	const { theme } = await readJson(request);
	if (!isTheme(theme)) error(400, 'Unknown theme');

	await db.update(profiles).set({ theme }).where(eq(profiles.userId, locals.profile.userId));
	return new Response(null, { status: 204 });
}
