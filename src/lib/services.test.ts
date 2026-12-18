import { afterEach, describe, expect, it, vi } from 'vitest';
import { healthOf, noteFailure, noteResponse, onHealth, serviceOf } from './services';
import { fetchWithRetry } from './fetchRetry';

describe('serviceOf', () => {
	it('knows each service by its host', () => {
		expect(serviceOf('https://api.chess.com/pub/player/x')).toBe('chesscom');
		expect(serviceOf('https://lichess.org/api/puzzle/next')).toBe('lichess');
		expect(serviceOf('https://explorer.lichess.ovh/masters?play=e2e4')).toBe('explorer');
		expect(serviceOf('/api/players/x')).toBeUndefined();
		expect(serviceOf('https://example.com/')).toBeUndefined();
	});
});

describe('noting what requests saw', () => {
	const heard: [string, string][] = [];
	const stop = onHealth((id, health) => heard.push([id, health]));
	afterEach(() => {
		heard.length = 0;
		vi.unstubAllGlobals();
	});

	it('counts only a 5xx as down', () => {
		expect(healthOf(503)).toBe('down');
		expect(healthOf(404)).toBe('up');
		expect(healthOf(429)).toBe('up');
		noteResponse('https://lichess.org/api/x', 502);
		noteResponse('https://api.chess.com/pub/x', 200);
		expect(heard).toEqual([
			['lichess', 'down'],
			['chesscom', 'up']
		]);
	});

	it('ignores aborted requests and a browser that is offline', () => {
		noteFailure('https://lichess.org/api/x', new DOMException('stop', 'AbortError'));
		vi.stubGlobal('navigator', { onLine: false });
		noteFailure('https://lichess.org/api/x', new TypeError('Failed to fetch'));
		expect(heard).toEqual([]);
		vi.stubGlobal('navigator', { onLine: true });
		noteFailure('https://lichess.org/api/x', new TypeError('Failed to fetch'));
		expect(heard).toEqual([['lichess', 'down']]);
	});

	it('hears from fetchWithRetry once it gives up, not on each retry', async () => {
		const fake = vi.fn(async () => new Response('', { status: 503 }));
		await fetchWithRetry('https://api.chess.com/pub/x', undefined, {
			fetch: fake,
			sleep: async () => {}
		});
		expect(fake).toHaveBeenCalledTimes(3);
		expect(heard).toEqual([['chesscom', 'down']]);
		stop();
	});
});
