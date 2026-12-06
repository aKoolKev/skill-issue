import { describe, expect, it } from 'vitest';
import { backoff, fetchWithRetry } from './fetchRetry';

/** A fake fetch answering with these statuses in turn ('throw' = no answer) */
function fakeFetch(...answers: (number | 'throw')[]) {
	let calls = 0;
	const fn = (async () => {
		const answer = answers[Math.min(calls++, answers.length - 1)];
		if (answer === 'throw') throw new TypeError('Failed to fetch');
		return new Response(null, { status: answer, headers: { 'retry-after': '' } });
	}) as typeof fetch;
	return { fn, calls: () => calls };
}

const slept: number[] = [];
const sleep = async (ms: number) => void slept.push(ms);

describe('fetchWithRetry', () => {
	it('retries 429s and 5xx, then returns the good answer', async () => {
		const fake = fakeFetch(429, 503, 200);
		const res = await fetchWithRetry('x', undefined, { fetch: fake.fn, sleep });
		expect(res.status).toBe(200);
		expect(fake.calls()).toBe(3);
	});

	it('gives up after the last try with the last answer', async () => {
		const fake = fakeFetch(429);
		expect((await fetchWithRetry('x', undefined, { fetch: fake.fn, sleep })).status).toBe(429);
		expect(fake.calls()).toBe(3);
	});

	it('does not retry a 404', async () => {
		const fake = fakeFetch(404, 200);
		expect((await fetchWithRetry('x', undefined, { fetch: fake.fn, sleep })).status).toBe(404);
		expect(fake.calls()).toBe(1);
	});

	it('retries a dropped connection, and throws if it never comes back', async () => {
		expect(
			(await fetchWithRetry('x', undefined, { fetch: fakeFetch('throw', 200).fn, sleep })).status
		).toBe(200);
		await expect(
			fetchWithRetry('x', undefined, { fetch: fakeFetch('throw').fn, sleep })
		).rejects.toThrow();
	});
});

describe('backoff', () => {
	it('doubles, or follows Retry-After up to the cap', () => {
		expect(backoff(1, 1000, null, 60_000)).toBe(1000);
		expect(backoff(3, 1000, null, 60_000)).toBe(4000);
		expect(backoff(1, 1000, '5', 60_000)).toBe(5000);
		expect(backoff(1, 1000, '600', 60_000)).toBe(60_000);
	});
});
