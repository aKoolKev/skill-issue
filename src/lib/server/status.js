// Asks the outside services the app depends on whether they're answering: one small public
// request each, identified with a User-Agent. Used by /api/status (the outage banner) and /admin.
// Only a 5xx, a timeout or no answer counts as down; a 403 or 429 means they're turning this
// server away (rate limits, bot checks), which says nothing about whether they're up for users.

// Lichess asks API clients to say who they are; chess.com turns away requests that don't
const USER_AGENT = 'SkillIssue-status (+https://skill-issue-chess.netlify.app)';
const TIMEOUT_MS = 5000;
const SLOW_MS = 3500;

/** The cheapest public request to each service ($lib/services.ts names them) */
const PROBES = {
	chesscom: 'https://api.chess.com/pub/player/erik',
	lichess: 'https://lichess.org/api/puzzle/daily',
	explorer: 'https://explorer.lichess.ovh/masters?play=e2e4&moves=0&topGames=0'
};

/** @param {string} url */
async function probe(url) {
	const started = Date.now();
	/** @type {import('$lib/services').Health} */
	let health;
	try {
		const response = await fetch(url, {
			headers: { 'user-agent': USER_AGENT, accept: 'application/json' },
			signal: AbortSignal.timeout(TIMEOUT_MS)
		});
		await response.body?.cancel();
		if (response.status >= 500) health = 'down';
		else if (response.status === 403 || response.status === 429) health = 'unknown';
		else health = Date.now() - started > SLOW_MS ? 'slow' : 'up';
	} catch {
		health = 'down';
	}
	return { health, ms: Date.now() - started };
}

/** @type {{ at: number, result: Record<string, { health: string, ms: number }> } | undefined} */
let last;

/**
 * Each service's health and how long it took to answer, kept 90 s (or 20 s when `fresh`)
 * @param {{ fresh?: boolean }} [options]
 */
export async function checkServices({ fresh = false } = {}) {
	const age = last ? Date.now() - last.at : Infinity;
	if (!last || age > 90_000 || (fresh && age > 20_000)) {
		const entries = await Promise.all(
			Object.entries(PROBES).map(async ([id, url]) => [id, await probe(url)])
		);
		last = { at: Date.now(), result: Object.fromEntries(entries) };
	}
	return { checked: new Date(last.at).toISOString(), services: last.result };
}
