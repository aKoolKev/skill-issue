/**
 * Where to go after signing in: the page that sent them here (?redirectTo=, set by
 * hooks.server.js and the invite page), or home (/). Only paths on this site: a browser reads
 * "//evil.com" and "/\evil.com" as other sites, so anything that doesn't resolve to our own
 * origin is dropped.
 *
 * @param {URL} url
 */
export function destination(url) {
	const to = url.searchParams.get('redirectTo');
	if (!to?.startsWith('/') || to.startsWith('//') || to.includes('\\')) return '/';
	const resolved = new URL(to, url.origin);
	return resolved.origin === url.origin ? resolved.pathname + resolved.search : '/';
}
