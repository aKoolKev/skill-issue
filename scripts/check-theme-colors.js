// Fails if a component colors text with a raw shade instead of the contrast-safe utilities
// in layout.css (text-accent, preset-accent, text-tint-*, text-muted, text-danger, ...).
// Raw shades like text-primary-600 or preset-filled-primary-500 pass in some themes and
// fail in others; the utilities pick a passing shade per theme (scripts/theme-contrast.js).
//
// Flags, in src/**/*.{svelte,ts,js}:
//   - text / fill presets / rings in a theme color with a number: text-warning-600,
//     preset-filled-primary-500, preset-tonal-primary, ring-primary-500
//   - Tailwind's fixed palettes (red-500, slate-700...), white/black, hex and rgb() colors
// Surface shades (cards, borders) and bg-* swatches are allowed: they aren't text.
// To allow one line on purpose, put `theme-colors-ignore` in a comment on it.

import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const THEME = '(?:primary|secondary|tertiary|success|warning|error)';
const PALETTE =
	'(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)';
const RULES = [
	[
		new RegExp(`\\b(?:text|ring|outline|decoration)-${THEME}-\\d`),
		'use text-accent, text-tint-*, text-danger or ring-accent'
	],
	[
		new RegExp(`\\bpreset-(?:filled|tonal|outlined)-${THEME}\\b`),
		'use preset-accent, preset-accent-soft or preset-danger'
	],
	[new RegExp(`\\b[a-z]+-${PALETTE}-\\d{2,3}\\b`), "Tailwind's fixed colors ignore the theme"],
	[/\b(?:text|bg|border|ring)-(?:white|black)\b/, 'white/black ignore the theme'],
	[/(?:#[0-9a-f]{3,8}\b|\brgba?\()/i, 'hard-coded color']
];

function* files(dir) {
	for (const name of readdirSync(dir)) {
		const path = join(dir, name);
		if (statSync(path).isDirectory()) yield* files(path);
		else if (/\.(svelte|ts|js)$/.test(name)) yield path;
	}
}

const problems = [];
for (const file of files(join(ROOT, 'src'))) {
	readFileSync(file, 'utf8')
		.split('\n')
		.forEach((line, i) => {
			if (line.includes('theme-colors-ignore')) return;
			for (const [re, why] of RULES) {
				const m = re.exec(line);
				if (m) problems.push(`${relative(ROOT, file)}:${i + 1}  ${m[0]}  (${why})`);
			}
		});
}

if (problems.length) {
	console.error(
		`Raw colors found; use the contrast-safe utilities in layout.css:\n  ${problems.join('\n  ')}`
	);
	process.exit(1);
}
console.log('Theme colors OK.');
