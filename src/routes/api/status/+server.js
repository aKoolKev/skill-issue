import { json } from '@sveltejs/kit';

/**
 * Whether the outside services the app needs are answering ($lib/services.ts lists them), for the
 * outage banner on start-up. One small request to each, at most every couple of minutes: the
 * answer is kept in memory for 90 s and cached by Netlify's CDN for 2 minutes, so visitors
 * don't add load to chess.com or Lichess.
 *
 * Only a 5xx, a timeout or no answer counts as down. A 403 or 429 means they're turning this
 * server away (rate limits, bot checks), which says nothing about whether they're up for you.
 */

// Lichess asks API clients to say who they are; chess.com turns away requests that don't
const USER_AGENT = 'SkillIssue-status (+https://skill-issues.netlify.app)';
const TIMEOUT_MS = 5000;
const SLOW_MS = 3500;

/** The cheapest public request to each service */
const PROBES = {
	chesscom: 'https://api.chess.com/pub/player/erik',
	lichess: 'https://lichess.org/api/puzzle/daily',
	explorer: 'https://explorer.lichess.ovh/masters?play=e2e4&moves=0&topGames=0'
};

/** @param {string} url @returns {Promise<import('$lib/services').Health>} */
async function probe(url) {
	const started = Date.now();
	try {
		const response = await fetch(url, {
			headers: { 'user-agent': USER_AGENT, accept: 'application/json' },
			signal: AbortSignal.timeout(TIMEOUT_MS)
		});
		await response.body?.cancel();
		if (response.status >= 500) return 'down';
		if (response.status === 403 || response.status === 429) return 'unknown';
		return Date.now() - started > SLOW_MS ? 'slow' : 'up';
	} catch {
		return 'down';
	}
}

/** @type {{ at: number, body: { services: Record<string, string>, checked: string } } | undefined} */
let last;

/** @type {import('./$types').RequestHandler} */
export async function GET({ url }) {
	// "Check again" asks for a fresh look, but never more than once every 20 s
	const fresh = url.searchParams.has('fresh');
	const age = last ? Date.now() - last.at : Infinity;
	if (!last || age > 90_000 || (fresh && age > 20_000)) {
		const entries = await Promise.all(
			Object.entries(PROBES).map(async ([id, url]) => [id, await probe(url)])
		);
		last = {
			at: Date.now(),
			body: { services: Object.fromEntries(entries), checked: new Date().toISOString() }
		};
	}
	return json(last.body, {
		headers: fresh
			? { 'cache-control': 'no-store' }
			: {
					'cache-control': 'public, max-age=60',
					'netlify-cdn-cache-control': 'public, s-maxage=120, stale-while-revalidate=60'
				}
	});
}
