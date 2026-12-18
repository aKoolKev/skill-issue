import { PUBLIC_PATHS } from '$lib/seo';

/**
 * Every public page, for search engines ($lib/seo.ts lists them; robots.txt points here). The
 * signed-in pages (/u/..., /profile) aren't in it.
 *
 * @type {import('./$types').RequestHandler}
 */
export function GET({ url }) {
	const urls = PUBLIC_PATHS.map((path) => `\t<url><loc>${url.origin}${path}</loc></url>`).join(
		'\n'
	);
	return new Response(
		`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
		{ headers: { 'content-type': 'application/xml', 'cache-control': 'public, max-age=3600' } }
	);
}
