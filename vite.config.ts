import tailwindcss from '@tailwindcss/vite';
import adapter from '@sveltejs/adapter-netlify';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vitest/config';

export default defineConfig({
	// Which commit is deployed and when it was built, for /admin (COMMIT_REF is set in Netlify's builds, GITHUB_SHA in Actions)
	define: {
		__BUILD_SHA__: JSON.stringify(process.env.COMMIT_REF ?? process.env.GITHUB_SHA ?? 'local'),
		__BUILD_TIME__: JSON.stringify(new Date().toISOString())
	},
	plugins: [
		tailwindcss(),
		sveltekit({
			compilerOptions: {
				// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},

			// Pinned to Netlify (not adapter-auto): the spare deploy builds on GitHub Actions
			// (.github/workflows/deploy.yml), where adapter-auto can't tell it's a Netlify build.
			// Node 24 for the function, the same Node CI builds with (.github/actions/setup)
			adapter: adapter({ nodeVersion: 'nodejs24.x' }),

			// SvelteKit 3 no longer makes $lib itself (its default is #lib); every import here uses
			// $lib, so it's declared once instead of rewriting them all
			alias: { $lib: 'src/lib', '$lib/*': 'src/lib/*' },

			// Content-Security-Policy: only our own scripts run (SvelteKit adds a nonce to its own
			// inline ones, and app.html's), and no other site can show the app in a frame.
			// Styles allow inline: Svelte transitions and Skeleton set style attributes.
			// A recipe that loads pictures from elsewhere (a bucket, a cover-art API) adds that
			// host to img-src. Other headers: hooks.server.js.
			// Skill Issue adds chess.com's and Lichess's public APIs (connect-src), chess.com's avatars
			// (img-src), and Stockfish, a WebAssembly engine run in a Web Worker from static/engine/
			// (wasm-unsafe-eval, worker-src).
			csp: {
				mode: 'nonce',
				directives: {
					'default-src': ['self'],
					'script-src': ['self', 'wasm-unsafe-eval'],
					'worker-src': ['self'],
					'style-src': ['self', 'unsafe-inline'],
					'img-src': ['self', 'data:', 'blob:', 'https://images.chesscomfiles.com'],
					'font-src': ['self', 'data:'],
					// Lichess Practice lessons, embedded with credit ($lib/studies.ts)
					'frame-src': ['https://lichess.org'],
					'connect-src': [
						'self',
						'https://api.chess.com',
						'https://lichess.org',
						// Master games for Guess the move ($lib/guess.ts)
						'https://explorer.lichess.ovh'
					],
					'object-src': ['none'],
					'base-uri': ['self'],
					'form-action': ['self'],
					'frame-ancestors': ['none']
				}
			}
		})
	],

	// Unit tests (npm test): pure logic next to the code it covers, no browser or database
	test: {
		include: ['src/**/*.test.ts'],
		environment: 'node'
	}
});
