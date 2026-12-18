// Builds the app's own themes (the "Custom" section of the theme picker) from a short
// recipe each: a hue and strength per color, plus fonts, corners and borders. Writes one
// Skeleton theme file per recipe to src/lib/custom-themes/, in the same format as
// Skeleton's own themes, so everything in the app (and scripts/theme-contrast.js) treats
// them the same way.
//
//   npm run themes:custom            regenerate the files
//   node scripts/custom-themes.js --check   fail if they're out of date (run by npm run lint)
//
// After changing a recipe, also run `npm run themes:contrast`.
// Theme-only touches that aren't Skeleton variables (glows) live in custom-themes/extras.css.

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { THEMES } from '../src/lib/themes.js';

const OUT_DIR = fileURLToPath(new URL('../src/lib/custom-themes/', import.meta.url));
// Non-color settings start from Cerberus (Skeleton's default) and each recipe overrides some
const BASE = fileURLToPath(
	new URL('../node_modules/@skeletonlabs/skeleton/src/themes/cerberus.css', import.meta.url)
);

const SERIF = `ui-serif, 'New York', 'Iowan Old Style', Georgia, serif`;
const ROUNDED = `ui-rounded, 'SF Pro Rounded', system-ui, sans-serif`;
const TYPEWRITER = `'American Typewriter', 'Courier Prime', 'Courier New', Courier, ui-monospace, monospace`;
const HEAVY = `'Arial Black', 'Helvetica Neue', Helvetica, Arial, sans-serif`;

// Lightness curves a recipe can pick instead of the default (see Ramps below)
// BRIGHT: yellows and limes only look like themselves when light, so they stay light longer
const BRIGHT = [0.98, 0.96, 0.94, 0.92, 0.89, 0.86, 0.76, 0.65, 0.54, 0.44, 0.34];

// ---- The recipes ------------------------------------------------------------------------
// Each color: h = hue (0-360), c = how vivid at its strongest (0.04 grey-ish .. 0.25 neon).
// surface: the backgrounds and text. Its c can be a pair, [light end, dark end], so a theme
// keeps its tint in the mode it's made for and stays calm in the other. Dark-first themes get very dark low shades, so the
// dark mode page (surface-950) and cards (surface-900) sit deep and moody. void: darker
// still, close to true black. Any color can also take its own lightness curve, l.
export const CUSTOM_THEMES = [
	{
		id: 'grandmaster',
		label: 'Grandmaster',
		// The app's default. A championship hall: ivory and tournament-felt green by day; by
		// night an ebony board room, deep and quiet, with brass and gold catching the light.
		// Claret, like a leather scorebook, for the third color. Serif headings like a chess
		// classic. Soft depth on cards and buttons and a framed board (extras.css)
		surface: { h: 70, c: [0.014, 0.012], void: true },
		primary: { h: 160, c: 0.1 },
		secondary: { h: 82, c: 0.12 },
		tertiary: { h: 18, c: 0.13 },
		success: { h: 145, c: 0.12 },
		warning: { h: 75, c: 0.13 },
		error: { h: 25, c: 0.17 },
		vars: {
			'typo-heading--font-family': SERIF,
			'typo-heading--font-weight': '600',
			'typo-heading--letter-spacing': '-0.005em',
			'radius-base': '0.5rem',
			'radius-container': '0.875rem'
		}
	},
	{
		id: 'staunton',
		label: 'Staunton',
		// The old default. A tournament set: ivory and maple squares by day, walnut and ebony
		// by night, the green of a club board for the main color, walnut brown and brass for the
		// rest, and serif headings like an old chess book. Calm in both modes, so it's the one
		// every visitor sees first. A faint checkerboard sits behind the page (extras.css)
		surface: { h: 82, c: [0.018, 0.012] },
		primary: { h: 152, c: 0.11 },
		secondary: { h: 55, c: 0.09 },
		tertiary: { h: 85, c: 0.11 },
		success: { h: 140, c: 0.12 },
		warning: { h: 75, c: 0.13 },
		error: { h: 25, c: 0.17 },
		vars: {
			'typo-heading--font-family': SERIF,
			'typo-heading--font-weight': '700',
			'typo-heading--letter-spacing': '0.01em',
			'radius-base': '0.375rem',
			'radius-container': '0.625rem'
		}
	},
	{
		id: 'typewriter',
		label: 'Typewriter',
		// A typist's desk: cream paper (carbon black in dark mode), typed letters, and the
		// black-and-red ribbon. Spaced-out capital headings, underlined like on a typewriter
		// Own curve: light mode stays cream paper; dark mode is a deep carbon black with
		// clearly lighter charcoal cards and warm ivory type, like old typewriter keys
		surface: {
			h: 75,
			c: 0.018,
			l: [0.97, 0.93, 0.86, 0.76, 0.64, 0.52, 0.42, 0.34, 0.28, 0.22, 0.15]
		},
		primary: { h: 25, c: 0.17 },
		secondary: { h: 255, c: 0.04 },
		tertiary: { h: 245, c: 0.09 },
		success: { h: 150, c: 0.1 },
		warning: { h: 70, c: 0.12 },
		error: { h: 25, c: 0.17 },
		vars: {
			'typo-base--font-family': TYPEWRITER,
			'typo-heading--font-family': TYPEWRITER,
			'typo-heading--font-weight': '700',
			'typo-heading--letter-spacing': '0.15em',
			'typo-heading--text-transform': 'uppercase',
			'typo-base--line-height': '1.6',
			'radius-base': '0.125rem',
			'radius-container': '0.25rem',
			'corner-shape-base': 'square',
			'corner-shape-container': 'square'
		}
	},
	{
		id: 'paper',
		label: 'Paper',
		// Light first: cream paper, fountain-pen blue, brick and forest, a serif like a notebook.
		// By night: warm charcoal, not brown (the tint fades toward the dark end), with cards
		// clearly lighter than the page
		surface: {
			h: 80,
			c: [0.025, 0.008],
			l: [0.97, 0.93, 0.86, 0.76, 0.64, 0.52, 0.42, 0.34, 0.28, 0.22, 0.155]
		},
		primary: { h: 262, c: 0.15 },
		secondary: { h: 32, c: 0.15 },
		tertiary: { h: 150, c: 0.11 },
		success: { h: 145, c: 0.13 },
		warning: { h: 70, c: 0.14 },
		error: { h: 25, c: 0.18 },
		vars: {
			'typo-base--font-family': SERIF,
			'typo-heading--font-family': SERIF,
			'typo-heading--font-weight': '700',
			'typo-heading--letter-spacing': '-0.01em',
			'radius-base': '0.25rem',
			'radius-container': '0.375rem'
		}
	},
	{
		id: 'brutal',
		label: 'Brutal',
		// Light first: neubrutalism. Cream page, thick black outlines, hard offset shadows,
		// electric violet, lemon and hot pink, and chunky black headings
		surface: { h: 95, c: 0.015 },
		primary: { h: 280, c: 0.22 },
		secondary: { h: 105, c: 0.2, l: BRIGHT },
		tertiary: { h: 350, c: 0.2 },
		success: { h: 155, c: 0.16 },
		warning: { h: 75, c: 0.16 },
		error: { h: 25, c: 0.21 },
		vars: {
			'typo-heading--font-family': HEAVY,
			'typo-heading--font-weight': '900',
			'typo-heading--letter-spacing': '-0.02em',
			'radius-base': '0.375rem',
			'radius-container': '0.5rem',
			'default-border-width': '2px',
			'default-ring-width': '2px'
		}
	},
	{
		id: 'clay',
		label: 'Clay',
		// Light first: claymorphism. Soft lilac, peach and mint, everything puffy like it was
		// pressed out of modelling clay, with light from the top left
		surface: { h: 290, c: 0.025 },
		primary: { h: 295, c: 0.14 },
		secondary: { h: 45, c: 0.12 },
		tertiary: { h: 170, c: 0.11 },
		success: { h: 155, c: 0.13 },
		warning: { h: 75, c: 0.14 },
		error: { h: 20, c: 0.18 },
		vars: {
			'typo-base--font-family': ROUNDED,
			'typo-heading--font-family': ROUNDED,
			'typo-heading--font-weight': '800',
			'radius-base': '1.25rem',
			'radius-container': '2rem',
			'corner-shape-base': 'round',
			'corner-shape-container': 'squircle'
		}
	},
	{
		id: 'mono',
		label: 'Mono',
		// Minimal: pure greys, one weight of line, tight type; color only where it means
		// something (done, due, errors)
		surface: { h: 0, c: 0 },
		primary: { h: 0, c: 0 },
		secondary: { h: 0, c: 0 },
		tertiary: { h: 0, c: 0 },
		success: { h: 150, c: 0.12 },
		warning: { h: 75, c: 0.12 },
		error: { h: 25, c: 0.16 },
		vars: {
			'typo-heading--font-weight': '500',
			'typo-heading--letter-spacing': '-0.03em',
			'radius-base': '0.125rem',
			'radius-container': '0.25rem',
			'corner-shape-base': 'round',
			'corner-shape-container': 'round'
		}
	},
	{
		id: 'abyss',
		label: 'Abyss',
		// The deep sea: blue-black water, glowing aqua, coral and jellyfish violet
		// By day the water clears: a light, barely blue page
		surface: { h: 235, c: [0.012, 0.045], deep: true },
		primary: { h: 185, c: 0.14 },
		secondary: { h: 30, c: 0.17 },
		tertiary: { h: 300, c: 0.17 },
		success: { h: 165, c: 0.14 },
		warning: { h: 80, c: 0.15 },
		error: { h: 15, c: 0.19 },
		vars: {
			'typo-heading--font-weight': '600',
			'typo-heading--letter-spacing': '-0.02em',
			'radius-base': '0.75rem',
			'radius-container': '1.25rem'
		}
	},
	{
		id: 'library',
		label: 'Library',
		// A library after hours: green-black shelves, a brass lamp, oxblood leather and ink
		// blue, a serif with small-caps headings like the spine of an old book
		// By day: old paper with a hint of green, not a green page
		surface: { h: 150, c: [0.01, 0.025], deep: true },
		primary: { h: 80, c: 0.13 },
		secondary: { h: 20, c: 0.15 },
		tertiary: { h: 255, c: 0.09 },
		success: { h: 150, c: 0.12 },
		warning: { h: 75, c: 0.13 },
		error: { h: 25, c: 0.17 },
		vars: {
			'typo-base--font-family': SERIF,
			'typo-heading--font-family': SERIF,
			'typo-heading--font-weight': '600',
			'typo-heading--letter-spacing': '0.04em',
			'typo-base--line-height': '1.6',
			'radius-base': '0.25rem',
			'radius-container': '0.375rem'
		}
	},
	{
		id: 'sakura',
		label: 'Sakura',
		// Anime night sky: plum dusk, cherry-blossom pink, sky blue and lavender, bubbly shapes
		// By day: a blush of pink, not a pink page
		surface: { h: 320, c: [0.014, 0.035], deep: true },
		primary: { h: 350, c: 0.16 },
		secondary: { h: 230, c: 0.13 },
		tertiary: { h: 295, c: 0.14 },
		success: { h: 165, c: 0.14 },
		warning: { h: 80, c: 0.15 },
		error: { h: 15, c: 0.2 },
		vars: {
			'typo-base--font-family': ROUNDED,
			'typo-heading--font-family': ROUNDED,
			'typo-heading--font-weight': '800',
			'radius-base': '1.25rem',
			'radius-container': '2rem',
			'default-ring-width': '2px',
			'corner-shape-base': 'round',
			'corner-shape-container': 'round'
		}
	},
	{
		id: 'phantom',
		label: 'Phantom',
		// A mischievous ghost: shadowy purple-black, ghost purple, glowing red eyes and a
		// pale grin, chunky rounded type
		// Its own curve: a near-black page (950) but clearly lighter cards (900) and
		// borders (800), so cards don't sink into the background
		surface: {
			h: 300,
			// By day: a faint lavender, the haze fades
			c: [0.02, 0.05],
			l: [0.97, 0.93, 0.86, 0.75, 0.62, 0.5, 0.4, 0.33, 0.28, 0.22, 0.13]
		},
		primary: { h: 305, c: 0.18 },
		secondary: { h: 15, c: 0.23 },
		tertiary: { h: 290, c: 0.05, l: BRIGHT },
		success: { h: 160, c: 0.15 },
		warning: { h: 80, c: 0.16 },
		error: { h: 25, c: 0.22 },
		vars: {
			'typo-base--font-family': ROUNDED,
			'typo-heading--font-family': ROUNDED,
			'typo-heading--font-weight': '900',
			'typo-heading--letter-spacing': '0.01em',
			'radius-base': '1rem',
			'radius-container': '1.5rem',
			'default-ring-width': '2px',
			'corner-shape-base': 'round',
			'corner-shape-container': 'squircle'
		}
	}
];

// ---- Ramps ------------------------------------------------------------------------------
const SHADES = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];
// Lightness per shade. Accent colors peak in vividness around 500.
const COLOR_L = [0.97, 0.93, 0.87, 0.8, 0.73, 0.66, 0.58, 0.5, 0.42, 0.35, 0.28];
// Surfaces: normal themes, and "deep" ones whose dark end goes near-black
const SURFACE_L = [0.97, 0.93, 0.86, 0.77, 0.66, 0.55, 0.45, 0.36, 0.29, 0.23, 0.18];
const DEEP_SURFACE_L = [0.96, 0.91, 0.84, 0.74, 0.62, 0.5, 0.39, 0.3, 0.23, 0.18, 0.14];
// Cards (900) and borders (800) sit clearly above the near-black page (950), so they
// don't sink into it
const VOID_SURFACE_L = [0.97, 0.93, 0.86, 0.75, 0.61, 0.47, 0.37, 0.3, 0.26, 0.2, 0.115];

// OKLCH -> linear sRGB, to keep every shade inside what screens can show
function toLinearRgb(l, c, h) {
	const a = c * Math.cos((h * Math.PI) / 180);
	const b = c * Math.sin((h * Math.PI) / 180);
	const l_ = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
	const m_ = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
	const s_ = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
	return [
		4.0767416621 * l_ - 3.3077115913 * m_ + 0.2309699292 * s_,
		-1.2684380046 * l_ + 2.6097574011 * m_ - 0.3413193965 * s_,
		-0.0041960863 * l_ - 0.7034186147 * m_ + 1.707614701 * s_
	];
}
const inGamut = (l, c, h) => toLinearRgb(l, c, h).every((v) => v >= 0 && v <= 1);
const luminance = (l, c, h) => {
	const [r, g, b] = toLinearRgb(l, c, h).map((v) => Math.min(1, Math.max(0, v)));
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

function ramp({ h, c }, lightness, flat = false) {
	return lightness.map((l, i) => {
		// c can be a pair, [light end, dark end], blended across the shades: a theme can be
		// tinted in its own mode and calmer in the other (see the surface recipes)
		const base = Array.isArray(c) ? c[0] + ((c[1] - c[0]) * i) / (lightness.length - 1) : c;
		// Accents are most vivid mid-ramp and calmer at the very light and dark ends
		let chroma = flat ? base : base * (1 - Math.min(0.75, Math.abs(l - 0.62) * 1.6));
		while (chroma > 0 && !inGamut(l, chroma, h)) chroma -= 0.002;
		return { l, c: Math.max(0, chroma), h };
	});
}

const fmt = ({ l, c, h }) => `oklch(${(l * 100).toFixed(2)}% ${c.toFixed(4)} ${h.toFixed(2)}deg)`;

function colorVars(name, shades) {
	const lines = shades.map((s, i) => `\t--color-${name}-${SHADES[i]}: ${fmt(s)};`);
	lines.push(`\t--color-${name}-contrast-dark: var(--color-${name}-950);`);
	lines.push(`\t--color-${name}-contrast-light: var(--color-${name}-50);`);
	const dark = luminance(shades[10].l, shades[10].c, shades[10].h);
	const light = luminance(shades[0].l, shades[0].c, shades[0].h);
	for (const [i, s] of shades.entries()) {
		// Text on each shade: whichever end of the ramp reads better on it
		const y = luminance(s.l, s.c, s.h);
		const onDark = (Math.max(y, dark) + 0.05) / (Math.min(y, dark) + 0.05);
		const onLight = (Math.max(y, light) + 0.05) / (Math.min(y, light) + 0.05);
		lines.push(
			`\t--color-${name}-contrast-${SHADES[i]}: var(--color-${name}-contrast-${onDark >= onLight ? 'dark' : 'light'});`
		);
	}
	return lines;
}

function build(theme) {
	// Cerberus's non-color settings (typography, spacing, shape), with this recipe's overrides
	const base = readFileSync(BASE, 'utf8');
	const body = base.slice(base.indexOf('{') + 1, base.indexOf('--color-root-bg-light'));
	const settings = [...body.matchAll(/--([\w-]+):\s*([^;]+);/g)].map(([, name, value]) => {
		const v = theme.vars[name] ?? value.trim();
		return `\t--${name}: ${v};`;
	});
	const lines = [
		`/* GENERATED by scripts/custom-themes.js: do not edit. Run \`npm run themes:custom\`. */`,
		'',
		`[data-theme='${theme.id}'] {`,
		...settings,
		'\t--color-root-bg-light: var(--color-surface-50);',
		'\t--color-root-bg-dark: var(--color-surface-950);',
		'\t--color-brand-light: var(--color-primary-500);',
		'\t--color-brand-contrast-light: var(--color-primary-contrast-500);',
		'\t--color-brand-dark: var(--color-primary-500);',
		'\t--color-brand-contrast-dark: var(--color-primary-contrast-500);'
	];
	for (const name of ['primary', 'secondary', 'tertiary', 'success', 'warning', 'error']) {
		lines.push(...colorVars(name, ramp(theme[name], theme[name].l ?? COLOR_L)));
	}
	const surfaceL =
		theme.surface.l ??
		(theme.surface.void ? VOID_SURFACE_L : theme.surface.deep ? DEEP_SURFACE_L : SURFACE_L);
	lines.push(...colorVars('surface', ramp(theme.surface, surfaceL, true)));
	lines.push('}', '');
	return lines.join('\n');
}

// Every recipe needs an entry (custom: true) in src/lib/themes.js, and the other way round
const listed = THEMES.filter((t) => t.custom).map((t) => t.id);
const built = CUSTOM_THEMES.map((t) => t.id);
if (listed.join() !== built.join()) {
	throw new Error(`themes.js custom themes [${listed}] don't match the recipes [${built}]`);
}

// Only when run directly (theme-contrast.js imports the list without writing anything)
if (import.meta.url === `file://${process.argv[1]}`) {
	mkdirSync(OUT_DIR, { recursive: true });
	let stale = false;
	for (const theme of CUSTOM_THEMES) {
		const path = `${OUT_DIR}${theme.id}.css`;
		const css = build(theme);
		if (process.argv.includes('--check')) {
			let current = '';
			try {
				current = readFileSync(path, 'utf8');
			} catch {
				/* missing counts as out of date */
			}
			if (current !== css) stale = true;
		} else {
			writeFileSync(path, css);
		}
	}
	if (stale) {
		console.error('Custom themes are out of date. Run `npm run themes:custom`.');
		process.exit(1);
	}
	console.log(
		`${process.argv.includes('--check') ? 'Custom themes OK' : 'Wrote custom themes'}: ${CUSTOM_THEMES.length}.`
	);
}
