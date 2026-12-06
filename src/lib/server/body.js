import { error } from '@sveltejs/kit';

/**
 * A JSON endpoint's body as an object. A body that isn't JSON, or is JSON but not an object
 * (null, a number, a list), gets a 400 instead of crashing the handler with a 500.
 *
 * @param {Request} request
 * @returns {Promise<Record<string, any>>}
 */
export async function readJson(request) {
	/** @type {unknown} */
	let body;
	try {
		body = await request.json();
	} catch {
		error(400, 'Expected a JSON body');
	}
	if (typeof body !== 'object' || body === null || Array.isArray(body)) {
		error(400, 'Expected a JSON object');
	}
	return /** @type {Record<string, any>} */ (body);
}
