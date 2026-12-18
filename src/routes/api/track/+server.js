import { countView, isRoute } from '$lib/server/traffic';

/**
 * One page view, sent by the browser after each navigation (+layout.svelte, sendBeacon). Only a
 * count goes in the database: the route id, today's date, whether it started a visit and whether
 * someone was signed in. Always answers 204, even for a route it won't count.
 *
 * @type {import('./$types').RequestHandler}
 */
export async function POST({ request, locals }) {
	try {
		const { route, visit } = JSON.parse(await request.text());
		if (isRoute(route) && !route.startsWith('/admin')) {
			await countView({ route, visit: visit === true, signedIn: Boolean(locals.user) });
		}
	} catch {
		// A bad body or a database hiccup: a lost count isn't worth an error
	}
	return new Response(null, { status: 204 });
}
