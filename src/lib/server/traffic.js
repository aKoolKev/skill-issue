import { sql } from 'drizzle-orm';
import { db } from './db';
import { traffic } from './db/schema';

// Counting page views for /admin, with nothing that identifies anyone ($lib/server/db/schema.js,
// traffic). The browser sends the page's route id after each navigation (+layout.svelte); only
// the app's real routes are counted, so a made-up path can't fill the table.

/** The app's page routes, as SvelteKit's route ids ("/library/[id]") */
const ROUTES = new Set(
	Object.keys(import.meta.glob('/src/routes/**/+page.svelte')).map((file) =>
		file
			.replace(/^\/src\/routes/, '')
			.replace(/\/\+page\.svelte$/, '')
			.replace(/^$/, '/')
	)
);

/** @param {unknown} route */
export const isRoute = (route) => typeof route === 'string' && ROUTES.has(route);

/**
 * Adds one view of `route` to today's count (UTC days)
 * @param {{ route: string, visit: boolean, signedIn: boolean }} view
 */
export async function countView({ route, visit, signedIn }) {
	const add = { views: 1, visits: visit ? 1 : 0, signedIn: signedIn ? 1 : 0 };
	await db
		.insert(traffic)
		.values({ day: sql`(now() at time zone 'utc')::date`, route, ...add })
		.onConflictDoUpdate({
			target: [traffic.day, traffic.route],
			set: {
				views: sql`${traffic.views} + 1`,
				visits: sql`${traffic.visits} + ${add.visits}`,
				signedIn: sql`${traffic.signedIn} + ${add.signedIn}`
			}
		});
}
