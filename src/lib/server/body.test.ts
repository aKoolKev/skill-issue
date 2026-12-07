import { describe, expect, it } from 'vitest';
import { readJson } from './body';

const request = (body: string, type = 'application/json', length?: number) =>
	new Request('http://x/api', {
		method: 'PUT',
		body,
		headers: { 'content-type': type, ...(length ? { 'content-length': String(length) } : {}) }
	});

/** The HTTP status readJson rejects with, or 'ok' */
async function status(req: Request, limit?: number) {
	try {
		await readJson(req, limit);
		return 'ok';
	} catch (e) {
		return (e as { status: number }).status;
	}
}

describe('readJson', () => {
	it('reads a JSON object', async () => {
		expect(await readJson(request('{"a":1}'))).toEqual({ a: 1 });
	});

	it('turns away other content types, non-objects and bad JSON', async () => {
		expect(await status(request('{"a":1}', 'text/plain'))).toBe(415);
		expect(await status(request('[1,2]'))).toBe(400);
		expect(await status(request('{oops'))).toBe(400);
	});

	it('turns away bodies over the limit, declared or not', async () => {
		expect(await status(request('{"a":1}', 'application/json', 5000), 1000)).toBe(413);
		expect(await status(request(JSON.stringify({ a: 'x'.repeat(2000) })), 1000)).toBe(413);
		expect(await status(request('{"a":1}'), 1000)).toBe('ok');
	});
});
