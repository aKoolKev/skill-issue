import { error } from '@sveltejs/kit';

/** The most a JSON body may be, in bytes, unless the endpoint says otherwise */
const DEFAULT_LIMIT = 100_000;

/**
 * A JSON endpoint's body as an object. A body that isn't JSON, or is JSON but not an object
 * (null, a number, a list), gets a 400 instead of crashing the handler with a 500. Must be sent as
 * application/json, and a body over `limit` bytes is turned away before it's read whole.
 *
 * @param {Request} request
 * @param {number} [limit] the most bytes to accept
 * @returns {Promise<Record<string, any>>}
 */
export async function readJson(request, limit = DEFAULT_LIMIT) {
	if (!request.headers.get('content-type')?.startsWith('application/json')) {
		error(415, 'Send JSON (Content-Type: application/json)');
	}
	const declared = Number(request.headers.get('content-length'));
	if (declared > limit) error(413, 'Too much to save');
	/** @type {string} */
	let text;
	try {
		text = await request.text();
	} catch {
		error(400, 'Expected a JSON body');
	}
	// Content-Length can be missing or wrong (chunked uploads), so measure what arrived too
	if (new TextEncoder().encode(text).length > limit) error(413, 'Too much to save');
	/** @type {unknown} */
	let body;
	try {
		body = JSON.parse(text);
	} catch {
		error(400, 'Expected a JSON body');
	}
	if (typeof body !== 'object' || body === null || Array.isArray(body)) {
		error(400, 'Expected a JSON object');
	}
	return /** @type {Record<string, any>} */ (body);
}
