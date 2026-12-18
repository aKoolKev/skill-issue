<script>
	import { asset } from '$app/paths';
	import { APP_NAME, pageTitle } from '$lib/title';

	// Who made what the app is built on, and under which license. Linked from the footer. The full
	// license texts of every shipped package are generated into /third-party-licenses.txt
	// (scripts/third-party-licenses.js), and Stockfish's next to the engine (/engine/COPYING.txt).
	const SOURCE = 'https://github.com/aKoolKev/skill-issue';

	const PIECES = [
		['cburnett', 'Colin M.L. Burnett', 'GPL v2+', 'https://www.gnu.org/licenses/gpl-2.0.html'],
		[
			'merida',
			'Armando Hernandez Marroquin',
			'GPL v2+',
			'https://www.gnu.org/licenses/gpl-2.0.html'
		],
		['chessnut', 'Alexis Luengas', 'Apache 2.0', 'https://www.apache.org/licenses/LICENSE-2.0'],
		['celtic, spatial, fantasy', 'Maurizio Monge', 'MIT', 'https://opensource.org/license/mit'],
		['pixel', 'therealqtpi', 'AGPL v3+', 'https://www.gnu.org/licenses/agpl-3.0.html'],
		['papercut', 'Nikolay Anzarov', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/'],
		['totoy', 'Kosal Sen', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/'],
		['rhosgfx', 'RhosGFX', 'CC0 1.0', 'https://creativecommons.org/publicdomain/zero/1.0/']
	];

	const LIBRARIES = [
		['Svelte and SvelteKit', 'MIT', 'https://github.com/sveltejs/kit'],
		['Skeleton', 'MIT', 'https://github.com/skeletonlabs/skeleton'],
		['Tailwind CSS', 'MIT', 'https://github.com/tailwindlabs/tailwindcss'],
		['Lucide icons', 'ISC', 'https://github.com/lucide-icons/lucide'],
		['LayerChart', 'MIT', 'https://github.com/techniq/layerchart'],
		['idb-keyval', 'Apache 2.0', 'https://github.com/jakearchibald/idb-keyval'],
		['Drizzle ORM', 'Apache 2.0', 'https://github.com/drizzle-team/drizzle-orm'],
		['Neon Auth and serverless driver', 'Apache 2.0 / MIT', 'https://github.com/neondatabase'],
		['Better Auth', 'MIT', 'https://github.com/better-auth/better-auth']
	];
</script>

<svelte:head><title>{pageTitle('Credits')}</title></svelte:head>

<article class="mx-auto max-w-prose space-y-4 p-6">
	<h1 class="h2">Credits and licenses</h1>
	<p>
		{APP_NAME} stands on open-source software and open data. Thank you to everyone below.
	</p>

	<h2 class="h4">{APP_NAME} itself</h2>
	<p>
		Free software under the
		<a class="anchor" href="https://www.gnu.org/licenses/gpl-3.0.html" rel="noreferrer"
			>GNU GPL, version 3 or later</a
		>. The full source code is on
		<a class="anchor" href={SOURCE} rel="noreferrer">GitHub</a>.
	</p>

	<h2 class="h4">Chess engine and board</h2>
	<ul class="list-disc space-y-1 pl-6">
		<li>
			<a class="anchor" href="https://stockfishchess.org" rel="noreferrer">Stockfish</a>, by the
			Stockfish developers, built for the browser as
			<a class="anchor" href="https://github.com/nmrugg/stockfish.js" rel="noreferrer"
				>stockfish.js</a
			>
			by Nathan Rugg. GPL v3; its license is served with the engine (<a
				class="anchor"
				href={asset('engine/COPYING.txt')}>COPYING.txt</a
			>).
		</li>
		<li>
			<a class="anchor" href="https://github.com/lichess-org/chessground" rel="noreferrer"
				>chessground</a
			>, the board, by Thibault Duplessis and Lichess. GPL v3 or later.
		</li>
		<li>
			<a class="anchor" href="https://github.com/jhlywa/chess.js" rel="noreferrer">chess.js</a>, the
			rules. Copyright (c) 2025, Jeff Hlywa. BSD 2-Clause.
		</li>
	</ul>

	<h2 class="h4">Piece sets</h2>
	<p>From Lichess’s open-source collection, unchanged.</p>
	<ul class="list-disc space-y-1 pl-6">
		{#each PIECES as [set, author, license, url] (set)}
			<li>
				<span class="font-medium">{set}</span> by {author},
				<a class="anchor" href={url} rel="noreferrer">{license}</a>
			</li>
		{/each}
	</ul>

	<h2 class="h4">Data</h2>
	<ul class="list-disc space-y-1 pl-6">
		<li>
			Your games come from
			<a class="anchor" href="https://www.chess.com/news/view/published-data-api" rel="noreferrer"
				>chess.com’s Published-Data API</a
			>
			and the
			<a class="anchor" href="https://lichess.org/api" rel="noreferrer">Lichess API</a>.
		</li>
		<li>
			Puzzles come from the
			<a class="anchor" href="https://database.lichess.org/#puzzles" rel="noreferrer"
				>Lichess puzzle database</a
			>
			(CC0), and master games from the
			<a class="anchor" href="https://lichess.org/analysis#explorer" rel="noreferrer"
				>Lichess opening explorer</a
			>.
		</li>
		<li>
			Opening names come from
			<a class="anchor" href="https://github.com/lichess-org/chess-openings" rel="noreferrer"
				>lichess-org/chess-openings</a
			>
			(CC0).
		</li>
	</ul>

	<h2 class="h4">Libraries</h2>
	<ul class="list-disc space-y-1 pl-6">
		{#each LIBRARIES as [name, license, url] (name)}
			<li>
				<a class="anchor" href={url} rel="noreferrer">{name}</a>, {license}
			</li>
		{/each}
	</ul>
	<p>
		Every package the app ships, with its full license text:
		<a class="anchor" href={asset('third-party-licenses.txt')}>third-party-licenses.txt</a>.
	</p>

	<h2 class="h4">Names and trademarks</h2>
	<p class="text-muted">
		Chess.com, Lichess and Stockfish are the names of their owners and are used here only to say
		where data and analysis come from. {APP_NAME} is not affiliated with, or endorsed by, any of them.
	</p>
</article>
