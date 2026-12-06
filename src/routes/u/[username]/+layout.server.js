import { redirect } from '@sveltejs/kit';

// The chess pages show only your own linked account. With none linked yet, link one first; any
// other player's URL goes to the same page for yours. (Signed out never gets here: hooks.server.js
// sends /u/... to sign in.)
/** @type {import('./$types').LayoutServerLoad} */
export const load = async ({ locals, params, url }) => {
	const me = locals.profile?.chessUsername;
	if (!me) redirect(303, '/link');
	if (params.username.toLowerCase() !== me) {
		const rest = url.pathname.replace(/^\/u\/[^/]+/, '');
		redirect(303, `/u/${encodeURIComponent(me)}${rest}${url.search}`);
	}
	return {};
};
