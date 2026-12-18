// fetch that tries again when the other side is busy: a 429 (rate limited), a 5xx, or a dropped
// connection. chess.com and Lichess both rate limit, and a 6-month load is many requests, so one
// hiccup shouldn't fail the lot. Other answers (200, 404...) come straight back.

export interface RetryOptions {
	/** Tries in all, the first included */
	tries?: number;
	/** Wait before the first retry, doubled each time after, in ms */
	baseMs?: number;
	/** The longest a Retry-After header can make us wait, in ms */
	maxWaitMs?: number;
	/** For tests */
	fetch?: typeof fetch;
	sleep?: (ms: number) => Promise<void>;
}

import { noteFailure, noteResponse } from './services';

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Whether an answer is worth trying again */
export const isRetryable = (status: number) => status === 429 || status >= 500;

/** How long to wait before try number `attempt` (1 = the first retry) */
export function backoff(
	attempt: number,
	baseMs: number,
	retryAfter: string | null,
	maxWaitMs: number
) {
	const seconds = Number(retryAfter);
	if (retryAfter && Number.isFinite(seconds)) return Math.min(seconds * 1000, maxWaitMs);
	return baseMs * 2 ** (attempt - 1);
}

export async function fetchWithRetry(
	url: string,
	init?: RequestInit,
	{
		tries = 3,
		baseMs = 1000,
		maxWaitMs = 60_000,
		fetch: doFetch = fetch,
		sleep = wait
	}: RetryOptions = {}
): Promise<Response> {
	for (let attempt = 1; ; attempt++) {
		let res: Response;
		try {
			res = await doFetch(url, init);
		} catch (error) {
			// No answer at all (offline, connection dropped)
			if (attempt >= tries) {
				noteFailure(url, error);
				throw error;
			}
			await sleep(backoff(attempt, baseMs, null, maxWaitMs));
			continue;
		}
		if (!isRetryable(res.status) || attempt >= tries) {
			// Tells the outage banner whether the service is answering ($lib/services.ts)
			noteResponse(url, res.status);
			return res;
		}
		await sleep(backoff(attempt, baseMs, res.headers.get('retry-after'), maxWaitMs));
	}
}
