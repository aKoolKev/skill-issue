// Writes static/third-party-licenses.txt: the name, version, license and full license text of
// every package the app ships (the runtime dependencies, the build-time packages whose code ends
// up in the page, and everything those depend on). MIT, BSD, ISC and Apache all ask for their
// notice to travel with the code, so the Credits page (/credits) links here. Runs after every
// npm install, next to copy-engine.js, so it always matches what's installed.
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const app = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));

// devDependencies whose code is bundled into the page (the rest only build, lint or test it)
const BUNDLED_DEV = [
	'svelte',
	'@sveltejs/kit',
	'@skeletonlabs/skeleton',
	'@skeletonlabs/skeleton-svelte',
	'@lucide/svelte',
	'tailwindcss'
];

/** The folder a package resolves to from `from`, the way Node looks for it (nearest node_modules up) */
function locate(name, from) {
	let dir = from;
	for (;;) {
		const candidate = join(dir, 'node_modules', name);
		if (existsSync(join(candidate, 'package.json'))) return candidate;
		const up = dirname(dir);
		if (up === dir) return null;
		dir = up;
	}
}

const found = new Map(); // "name@version" -> { name, version, license, dir }
function visit(name, from) {
	const dir = locate(name, from);
	if (!dir) return; // an optional dependency for another platform
	const pkg = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));
	const key = `${pkg.name}@${pkg.version}`;
	if (found.has(key)) return;
	const license =
		typeof pkg.license === 'string' ? pkg.license : (pkg.license?.type ?? 'see license text');
	found.set(key, { name: pkg.name, version: pkg.version, license, dir });
	for (const dep of Object.keys({ ...pkg.dependencies, ...pkg.optionalDependencies })) {
		visit(dep, dir);
	}
}
for (const name of [...Object.keys(app.dependencies ?? {}), ...BUNDLED_DEV]) visit(name, ROOT);

const LICENSE_FILE = /^(licen[cs]e|copying|notice)(\.(md|txt|markdown))?$/i;
const sections = [...found.values()]
	.sort((a, b) => a.name.localeCompare(b.name))
	.map(({ name, version, license, dir }) => {
		const files = readdirSync(dir).filter((f) => LICENSE_FILE.test(f));
		const text = files.map((f) => readFileSync(join(dir, f), 'utf8').trim()).join('\n\n');
		return `${'='.repeat(78)}\n${name} ${version} (${license})\n${'='.repeat(78)}\n\n${
			text || `No license file in the package; its package.json says ${license}.`
		}\n`;
	});

writeFileSync(
	join(ROOT, 'static', 'third-party-licenses.txt'),
	`Skill Issue is free software under the GNU GPL, version 3 or later:
https://github.com/aKoolKev/skill-issue

It is built with the open-source packages below. Each one's license and notice follows.
Credits for the engine, board, pieces and data: https://skill-issue-chess.netlify.app/credits

${sections.join('\n')}`
);
console.log(`Wrote static/third-party-licenses.txt (${found.size} packages)`);
