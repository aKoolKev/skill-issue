import { NEON_AUTH_BASE_URL, NEON_AUTH_COOKIE_SECRET } from '$app/env/private';
import {
	createAuthServer,
	extractNeonAuthCookies,
	handleAuthProxyRequest
} from '@neondatabase/auth/server';

// How long a signed-in check is answered from the signed session_data cookie before asking Neon
// Auth again (its default is 5 minutes). Every page load checks, so after 5 idle minutes the
// next page waited on that network call (issue 224). An hour means a session revoked elsewhere (a
// password change on another device) keeps working here for up to an hour; signing out on this
// device clears the cookie, so that still works at once.
const SESSION_CACHE_SECONDS = 60 * 60;

// Read per request (not at import), so building without a .env still works.
const config = () => {
	const baseUrl = NEON_AUTH_BASE_URL;
	const cookieSecret = NEON_AUTH_COOKIE_SECRET;
	if (!baseUrl || !cookieSecret) {
		throw new Error(
			'NEON_AUTH_BASE_URL and NEON_AUTH_COOKIE_SECRET must be set. Copy .env.example to .env and fill it in (README → Start a new app).'
		);
	}
	return { baseUrl, cookieSecret, sessionDataTtl: SESSION_CACHE_SECONDS };
};

/**
 * Neon Auth for one request: event.locals.auth (see hooks.server.js).
 * Use locals.auth.signIn.email(), signUp.email(), signOut() and getSession().
 *
 * @param {import('@sveltejs/kit').RequestEvent} event
 */
export const createAuth = (event) =>
	createAuthServer({
		...config(),
		context: () => ({
			getCookies: () => extractNeonAuthCookies(event.request.headers),
			// encode: SvelteKit would otherwise URL-encode (and break) the token
			setCookie: (name, value, opts) =>
				event.cookies.set(name, value, {
					path: '/',
					...opts,
					encode: (/** @type {string} */ v) => v
				}),
			getHeader: (name) => event.request.headers.get(name),
			getOrigin: () => event.request.headers.get('origin') ?? event.url.origin,
			getFramework: () => 'sveltekit'
		})
	});

/**
 * Passes /api/auth/* requests on to Neon Auth.
 *
 * @param {import('@sveltejs/kit').RequestEvent} event
 */
export const proxyAuth = (event) =>
	handleAuthProxyRequest({
		...config(),
		request: event.request,
		path: event.url.pathname.slice('/api/auth/'.length)
	});
