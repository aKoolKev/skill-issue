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
		// The default. A championship hall: ivory and tournament-felt green by day; by night an
		// ebony board room with brass and gold catching the light. Claret, like a leather
		// scorebook, for the third color. Serif headings like a chess classic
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
		id: 'walnut',
		label: 'Walnut',
		// A wooden club set: maple and walnut, honey-amber varnish for the main color, and the
		// green baize of the table
		surface: { h: 60, c: [0.022, 0.02], deep: true },
		primary: { h: 55, c: 0.12 },
		secondary: { h: 85, c: 0.11 },
		tertiary: { h: 150, c: 0.08 },
		success: { h: 140, c: 0.12 },
		warning: { h: 75, c: 0.13 },
		error: { h: 25, c: 0.17 },
		vars: {
			'typo-heading--font-family': SERIF,
			'typo-heading--font-weight': '700',
			'radius-base': '0.375rem',
			'radius-container': '0.625rem'
		}
	},
	{
		id: 'marble',
		label: 'Marble',
		// A stone set: cool white and black marble, steel cyan, a slate and a rose vein. Crisp,
		// tight type
		surface: { h: 230, c: [0.006, 0.012], deep: true },
		primary: { h: 210, c: 0.085 },
		secondary: { h: 250, c: 0.06 },
		tertiary: { h: 15, c: 0.09 },
		success: { h: 155, c: 0.11 },
		warning: { h: 75, c: 0.13 },
		error: { h: 25, c: 0.17 },
		vars: {
			'typo-heading--font-weight': '600',
			'typo-heading--letter-spacing': '-0.02em',
			'radius-base': '0.625rem',
			'radius-container': '1rem'
		}
	},
	{
		id: 'royal',
		label: 'Royal',
		// The king and queen: royal purple, crown gold and a ruby, on a deep velvet night
		surface: { h: 300, c: [0.012, 0.03], deep: true },
		primary: { h: 300, c: 0.13 },
		secondary: { h: 85, c: 0.13 },
		tertiary: { h: 15, c: 0.15 },
		success: { h: 150, c: 0.12 },
		warning: { h: 75, c: 0.13 },
		error: { h: 25, c: 0.17 },
		vars: {
			'typo-heading--font-family': SERIF,
			'typo-heading--font-weight': '600',
			'typo-heading--letter-spacing': '0.01em',
			'radius-base': '0.5rem',
			'radius-container': '0.875rem'
		}
	},
	{
		id: 'blitz',
		label: 'Blitz',
		// Bullet-fast: a charcoal night, an electric orange flag about to fall and a lightning
		// yellow, with heavy headings
		surface: { h: 265, c: [0.008, 0.018], void: true },
		primary: { h: 40, c: 0.19 },
		secondary: { h: 95, c: 0.17, l: BRIGHT },
		tertiary: { h: 250, c: 0.14 },
		success: { h: 150, c: 0.14 },
		warning: { h: 80, c: 0.15 },
		error: { h: 20, c: 0.19 },
		vars: {
			'typo-heading--font-weight': '800',
			'typo-heading--letter-spacing': '-0.025em',
			'radius-base': '0.125rem',
			'radius-container': '0.25rem'
		}
	},
	{
		id: 'correspondence',
		label: 'Correspondence',
		// Postal chess: a cream scoresheet, fountain-pen ink blue and a red postage stamp, with
		// typed headings
		surface: { h: 85, c: [0.024, 0.012] },
		primary: { h: 255, c: 0.12 },
		secondary: { h: 25, c: 0.15 },
		tertiary: { h: 140, c: 0.07 },
		success: { h: 145, c: 0.11 },
		warning: { h: 75, c: 0.12 },
		error: { h: 25, c: 0.17 },
		vars: {
			'typo-heading--font-family': TYPEWRITER,
			'typo-base--font-family': SERIF,
			'typo-heading--font-weight': '700',
			'radius-base': '0.25rem',
			'radius-container': '0.375rem'
		}
	},
	{
		id: 'rosewood',
		label: 'Rosewood',
		// A boxwood and rosewood set: blush pink-red rosewood, pale boxwood gold, a sage green.
		// Soft, rounded type
		surface: { h: 20, c: [0.018, 0.022], deep: true },
		primary: { h: 355, c: 0.12 },
		secondary: { h: 80, c: 0.1 },
		tertiary: { h: 160, c: 0.06 },
		success: { h: 145, c: 0.12 },
		warning: { h: 75, c: 0.13 },
		error: { h: 25, c: 0.17 },
		vars: {
			'typo-heading--font-family': ROUNDED,
			'typo-heading--font-weight': '700',
			'radius-base': '0.75rem',
			'radius-container': '1.25rem'
		}
	},
	{
		id: 'diagram',
		label: 'Diagram',
		// A book diagram: black and white, one red for the arrow. Nothing else
		surface: { h: 0, c: 0 },
		primary: { h: 25, c: 0.17 },
		secondary: { h: 0, c: 0 },
		tertiary: { h: 250, c: 0.06 },
		success: { h: 150, c: 0.11 },
		warning: { h: 75, c: 0.13 },
		error: { h: 25, c: 0.17 },
		vars: {
			'typo-heading--font-family': SERIF,
			'typo-heading--font-weight': '700',
			'radius-base': '0.25rem',
			'radius-container': '0.375rem'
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
