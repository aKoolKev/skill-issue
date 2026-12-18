// What search engines and link previews (Discord, iMessage, Reddit, X...) see for each page: a
// title and a description, filled in by the server for every page, even the ones drawn only in the
// browser (hooks.server.js puts metaTags() in place of %seo% in app.html). Previews don't run
// JavaScript, so this can't be left to each page's <svelte:head>.
import { CONCEPTS } from './data/library';
import { TOOLS } from './tools';
import { APP_NAME } from './title';

export interface Meta {
	title: string;
	description: string;
	/** Keep it out of search results: signed-in pages and one person's data */
	noindex?: boolean;
}

const HOME: Meta = {
	title: `${APP_NAME}: chess training from your own games`,
	description:
		'Free chess training built from your own chess.com or Lichess games: your blunders become flashcards, your openings become lessons, and Stockfish checks every move in your browser.'
};

const PAGES: Record<string, Meta> = {
	'/': HOME,
	'/library': {
		title: `Chess library: ${CONCEPTS.length} ideas every player should know · ${APP_NAME}`,
		description:
			'Forks, pins, back-rank mates, outposts, opposition and more, each explained with a board and a puzzle, plus the openings worth knowing first. Free, no account needed.'
	},
	'/library/quiz': {
		title: `Chess ideas quiz · ${APP_NAME}`,
		description:
			'Quiz yourself on chess tactics, checkmates, strategy and endgames: name the idea from its definition, or solve the position.'
	},
	'/tools': {
		title: `Free chess training tools · ${APP_NAME}`,
		description:
			'Threat spotter, Woodpecker puzzle cycles, calculation drill, guess the move in master games, endgame trainer, opening drill, board vision and a chess clock. No account needed.'
	},
	'/credits': {
		title: `Credits and licenses · ${APP_NAME}`,
		description: `The open-source software and open data ${APP_NAME} is built on.`
	},
	'/terms': { title: `Terms of Service · ${APP_NAME}`, description: HOME.description },
	'/privacy': { title: `Privacy · ${APP_NAME}`, description: HOME.description },
	'/login': { title: `Sign in · ${APP_NAME}`, description: HOME.description, noindex: true }
};
for (const tool of TOOLS) {
	PAGES[tool.path] = { title: `${tool.title} · ${APP_NAME}`, description: tool.text };
}
for (const concept of CONCEPTS) {
	PAGES[`/library/${concept.id}`] = {
		title: `${concept.name} in chess · ${APP_NAME}`,
		description: `${concept.summary} Learn the ${concept.name.toLowerCase()} with a board, examples and a puzzle.`
	};
}

/** The public pages, for the sitemap */
export const PUBLIC_PATHS = Object.keys(PAGES).filter((path) => !PAGES[path].noindex);

/** A page's title and description; private and unknown pages get the app's, and stay unindexed */
export function metaFor(pathname: string): Meta {
	const path = pathname.length > 1 ? pathname.replace(/\/$/, '') : pathname;
	return PAGES[path] ?? { ...HOME, noindex: true };
}

const escape = (text: string) =>
	text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** The <head> tags for a page at `url` */
export function metaTags(url: URL) {
	const meta = metaFor(url.pathname);
	const canonical = `${url.origin}${url.pathname === '/' ? '/' : url.pathname.replace(/\/$/, '')}`;
	const image = `${url.origin}/og-image.png`;
	const tags = [
		`<meta name="description" content="${escape(meta.description)}" />`,
		meta.noindex
			? '<meta name="robots" content="noindex" />'
			: `<link rel="canonical" href="${escape(canonical)}" />`,
		`<meta property="og:site_name" content="${APP_NAME}" />`,
		'<meta property="og:type" content="website" />',
		`<meta property="og:title" content="${escape(meta.title)}" />`,
		`<meta property="og:description" content="${escape(meta.description)}" />`,
		`<meta property="og:url" content="${escape(canonical)}" />`,
		`<meta property="og:image" content="${image}" />`,
		'<meta property="og:image:width" content="1200" />',
		'<meta property="og:image:height" content="630" />',
		`<meta property="og:image:alt" content="${APP_NAME}: chess training from your own games" />`,
		'<meta name="twitter:card" content="summary_large_image" />'
	];
	return tags.join('\n\t\t');
}
