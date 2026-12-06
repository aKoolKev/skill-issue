import { toaster } from '$lib/toaster';

/**
 * Sends JSON to one of our endpoints and returns the JSON it answers with.
 * On any failure it shows a toast and returns null, so callers only handle success.
 * explain: a 400's toast says the server's reason (e.g. "2 tasks start after that date")
 * instead of "Please try again", for checks the browser can't make itself.
 */
export async function sendJson<T>(
	url: string,
	method: string,
	body?: unknown,
	{ explain = false }: { explain?: boolean } = {}
): Promise<T | null> {
	const res = await send(url, method, body, { explain });
	return res ? res.json() : null;
}

/**
 * Like sendJson, for a save that sends a version check (expectedUpdatedAt): a 409 means
 * someone changed it first and nothing was saved. Both answers carry the task as the server
 * has it. Other failures show the usual toast and return null.
 */
export async function sendJsonChecked<T>(
	url: string,
	method: string,
	body: unknown
): Promise<{ saved: T } | { conflict: T } | null> {
	const res = await send(url, method, body, { allowConflict: true });
	if (!res) return null;
	const data: T = await res.json();
	return res.status === 409 ? { conflict: data } : { saved: data };
}

// The request itself: the Response when it worked (or a 409 the caller handles), else a toast
// and null
async function send(
	url: string,
	method: string,
	body: unknown,
	{ allowConflict = false, explain = false } = {}
): Promise<Response | null> {
	let res: Response;
	try {
		res = await fetch(url, {
			method,
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify(body),
			// Signed out? hooks.server.js redirects to /login. Don't follow it: we want JSON, not that page.
			redirect: 'manual'
		});
	} catch {
		// fetch only throws when no answer came back at all (offline, server down)
		toaster.error({
			title: "Couldn't reach the server",
			description: 'Check your connection and try again.'
		});
		return null;
	}

	// Checked before !res.ok: a redirect is also not ok, but this message is more useful
	if (res.type === 'opaqueredirect') {
		toaster.error({
			title: 'You were signed out',
			description: 'Refresh the page to sign in again.'
		});
		return null;
	}

	if (allowConflict && res.status === 409) return res;

	// Server said no: bad input (400) or a server error (500)
	if (!res.ok) {
		const reason = explain && res.status === 400 ? await reasonOf(res) : undefined;
		toaster.error({
			title: "Couldn't save your change",
			description: reason ?? 'Please try again.'
		});
		return null;
	}

	return res;
}

// The message a 400 carries (SvelteKit's error() answers { message }), if it has one
async function reasonOf(res: Response): Promise<string | undefined> {
	try {
		const body = await res.json();
		return typeof body?.message === 'string' ? body.message : undefined;
	} catch {
		return undefined;
	}
}
