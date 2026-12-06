import { redirect } from '@sveltejs/kit';

// Opening the app with "This is me" set goes straight to your own Today page. Only on a full page
// load: clicking Home inside the app (a data request) still shows the search, to look up others.
/** @type {import('./$types').PageServerLoad} */
export const load = async ({ locals, isDataRequest, url }) => {
	const me = locals.profile?.chessUsername;
	if (me && !isDataRequest && !url.searchParams.has('home')) {
		redirect(303, `/u/${encodeURIComponent(me)}/today`);
	}
	return {};
};
