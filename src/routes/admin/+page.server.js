import { error } from '@sveltejs/kit';
import { adminData } from '$lib/server/admin';

// The owner's dashboard: usage, traffic and the stack's health ($lib/server/admin.js). Only for
// accounts with profiles.is_admin, switched on by hand in the database. Everyone else gets a
// plain 404, so the page doesn't even admit it exists. Signed out never gets here (hooks.server.js).
/** @type {import('./$types').PageServerLoad} */
export const load = async ({ locals, setHeaders }) => {
	if (!locals.profile?.isAdmin) error(404, 'Not found');
	setHeaders({ 'cache-control': 'private, no-store' });
	return {
		...(await adminData()),
		build: { sha: __BUILD_SHA__, time: __BUILD_TIME__ }
	};
};
