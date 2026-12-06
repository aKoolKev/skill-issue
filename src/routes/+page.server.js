import { redirect } from '@sveltejs/kit';

// Signed in with a chess account linked, home is its Today page. Signed in without one, home asks
// for it (+page.svelte); signed out, it's the Welcome page.
/** @type {import('./$types').PageServerLoad} */
export const load = async ({ locals }) => {
	const me = locals.profile?.chessUsername;
	if (locals.user && me) redirect(303, `/u/${encodeURIComponent(me)}/today`);
	return {};
};
