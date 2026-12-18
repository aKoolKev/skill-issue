import { error, redirect } from '@sveltejs/kit';
import { createAuth, proxyAuth } from '$lib/server/auth';
import { ensureProfile } from '$lib/server/profiles';
import { themeOrDefault } from '$lib/themes';
import { metaTags } from '$lib/seo';

// Paths that need a signed-in user. Checked here rather than in a layout load,
// so form actions and endpoints under them are covered too.
// The chess pages are your own linked account's (/u/...), so they need one too.
const PROTECTED = ['/profile', '/u', '/admin'];

/** @param {string} pathname */
const isProtected = (pathname) =>
	PROTECTED.some((path) => pathname === path || pathname.startsWith(path + '/'));

/** @type {import('@sveltejs/kit/hooks').Handle} */
export async function handle({ event, resolve }) {
	// A path starting with // can make SvelteKit 2's enhanced forms navigate to another site
	// (GHSA-pfhg-q3qv-9q6r, fixed only in Kit 3). The app has no such URLs, so turn them away.
	if (event.url.pathname.startsWith('//')) error(404, 'Not found');

	// Neon Auth's own endpoints (sign-in, sign-up, session...) go straight through
	if (event.url.pathname.startsWith('/api/auth/')) return proxyAuth(event);

	event.locals.auth = createAuth(event);
	event.locals.user = null;
	event.locals.profile = null;

	// Only ask Neon when there's a session cookie to check.
	if (event.request.headers.get('cookie')?.includes('session_token')) {
		const { data } = await event.locals.auth.getSession();
		event.locals.user = data?.user ?? null;
	}

	if (!event.locals.user && isProtected(event.url.pathname)) {
		const back = event.url.pathname + event.url.search;
		redirect(303, `/login?redirectTo=${encodeURIComponent(back)}`);
	}

	// First visit after sign-up creates the user's profile row.
	if (event.locals.user) event.locals.profile = await ensureProfile(event.locals.user);

	// Fill in <html data-theme="%theme%"> (src/app.html) with the user's saved
	// theme, so the page draws in it from the first byte with no flash.
	const theme = themeOrDefault(event.locals.profile?.theme);
	const response = await resolve(event, {
		transformPageChunk: ({ html }) =>
			html.replace('%theme%', theme).replace('%seo%', metaTags(event.url))
	});
	for (const [name, value] of SECURITY_HEADERS) response.headers.set(name, value);
	return response;
}

// On every response, next to the Content-Security-Policy SvelteKit sets (csp in vite.config.ts):
// no showing the app in another site's frame (clickjacking), no guessing file types, links to
// other sites don't carry our URLs, HTTPS only, browser features the app never uses switched off,
// and pages we open in new tabs can't reach back into ours.
const SECURITY_HEADERS = [
	[
		'Permissions-Policy',
		'camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()'
	],
	['Cross-Origin-Opener-Policy', 'same-origin'],
	['X-Frame-Options', 'DENY'],
	['X-Content-Type-Options', 'nosniff'],
	['Referrer-Policy', 'strict-origin-when-cross-origin'],
	['Strict-Transport-Security', 'max-age=63072000; includeSubDomains']
];
