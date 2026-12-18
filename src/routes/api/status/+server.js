import { json } from '@sveltejs/kit';
import { checkServices } from '$lib/server/status';

/**
 * Whether chess.com and Lichess are answering, for the outage banner on start-up
 * ($lib/outages.svelte.ts). The server checks at most every 90 s ($lib/server/status.js) and
 * Netlify's CDN keeps the answer 2 minutes, so visitors don't add load to chess.com or Lichess.
 * ?fresh (Check again) gets a new look, at most every 20 s, and isn't cached.
 *
 * @type {import('./$types').RequestHandler}
 */
export async function GET({ url }) {
	const fresh = url.searchParams.has('fresh');
	const { checked, services } = await checkServices({ fresh });
	const health = Object.fromEntries(Object.entries(services).map(([id, s]) => [id, s.health]));
	return json(
		{ services: health, checked },
		{
			headers: fresh
				? { 'cache-control': 'no-store' }
				: {
						'cache-control': 'public, max-age=60',
						'netlify-cdn-cache-control': 'public, s-maxage=120, stale-while-revalidate=60'
					}
		}
	);
}
