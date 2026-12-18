// The outside services the app depends on, so that when one of them is down the app can say so
// (OutageBanner.svelte) and nobody blames Skill Issue. Two ways an outage is noticed:
//   - /api/status checks each one from the server on start-up (cached for a couple of minutes)
//   - a real request failing: fetchWithRetry and the puzzle and master-game fetches call
//     `noteResponse` / `noteFailure` with what happened, and a later success clears it

export type ServiceId = 'chesscom' | 'lichess' | 'explorer';
/** up: answering; slow: answering, but slowly; down: errors or no answer; unknown: couldn't tell */
export type Health = 'up' | 'slow' | 'down' | 'unknown';

export const SERVICES: Record<ServiceId, { name: string; host: string; affects: string }> = {
	chesscom: {
		name: 'chess.com',
		host: 'api.chess.com',
		affects: 'chess.com games and profiles may not load'
	},
	lichess: {
		name: 'Lichess',
		host: 'lichess.org',
		affects: 'Lichess games and the puzzles in Tools may not load'
	},
	explorer: {
		name: 'Lichess’s master games',
		host: 'explorer.lichess.ovh',
		affects: 'Guess the move may not find a game'
	}
};

/** Which service a URL belongs to, if any */
export function serviceOf(url: string): ServiceId | undefined {
	let host: string;
	try {
		host = new URL(url).hostname;
	} catch {
		return undefined;
	}
	return (Object.keys(SERVICES) as ServiceId[]).find((id) => SERVICES[id].host === host);
}

/**
 * What a response says about the service: a 5xx is it failing; anything else (200, 404 for a
 * missing player, 429 for asking too often) is it answering.
 */
export const healthOf = (status: number): Health => (status >= 500 ? 'down' : 'up');

type Listener = (id: ServiceId, health: Health) => void;
const listeners = new Set<Listener>();

/** Hears every outage or recovery a request notices; returns the way to stop listening */
export function onHealth(listener: Listener) {
	listeners.add(listener);
	return () => listeners.delete(listener);
}

function tell(url: string, health: Health) {
	const id = serviceOf(url);
	if (id) for (const listener of listeners) listener(id, health);
}

/** A request to `url` got an answer (after any retries) */
export const noteResponse = (url: string, status: number) => tell(url, healthOf(status));

/**
 * A request to `url` got no answer at all. Only counts when the browser is online: with no
 * connection it's the user's network, not the service.
 */
export function noteFailure(url: string, error: unknown) {
	if (error instanceof DOMException && error.name === 'AbortError') return;
	if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
	tell(url, 'down');
}

/** fetch that notes what happened, for requests that don't go through fetchWithRetry */
export async function watchedFetch(url: string, init?: RequestInit) {
	try {
		const response = await fetch(url, init);
		noteResponse(url, response.status);
		return response;
	} catch (error) {
		noteFailure(url, error);
		throw error;
	}
}
