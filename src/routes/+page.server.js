import { redirect } from '@sveltejs/kit';

// Signed in, home is your own games: today's session for the chess account you linked, or the
// page to link one. Signed out, the Welcome page.
/** @type {import('./$types').PageServerLoad} */
export const load = async ({ locals }) => {
	if (!locals.user) return {};
	const me = locals.profile?.chessUsername;
	redirect(303, me ? `/u/${encodeURIComponent(me)}/today` : '/link');
};
