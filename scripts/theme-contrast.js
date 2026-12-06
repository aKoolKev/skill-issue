// Picks, for every theme in the theme picker, a shade of each semantic color that meets
// WCAG AA contrast (4.5:1 text, 3:1 icons) against the backgrounds it's used on, in both
// light and dark mode, and writes them to src/routes/theme-contrast.css.
//
//   npm run themes:contrast          regenerate the file
//   node scripts/theme-contrast.js --check   fail if it's out of date (run by npm run lint)
//
// For each role it starts at the shade that looks right (e.g. primary-700 for text in light
// mode) and steps toward more contrast. If no shade of that color passes (Reign's lime is
// light at every shade), it darkens or lightens the color itself, keeping its hue, until it
// does. So every theme passes, and the components only use the utilities in layout.css
// (text-accent, preset-accent, text-tint-warning, ...), never raw shades.

import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { THEMES } from '../src/lib/themes.js';

const THEME_DIR = fileURLToPath(
	new URL('../node_modules/@skeletonlabs/skeleton/src/themes/', import.meta.url)
);
const CUSTOM_DIR = fileURLToPath(new URL('../src/lib/custom-themes/', import.meta.url));
const OUT = fileURLToPath(new URL('../src/routes/theme-contrast.css', import.meta.url));

const TEXT = 4.5; // WCAG 1.4.3, normal-size text
const ICON = 3; // WCAG 1.4.11, icons and UI parts
const MARGIN = 0.1; // computed colors aim a little past the line, so rounding can't fail them

// ---- What the app uses ----------------------------------------------------------------
// prefer: [light-mode shade, dark-mode shade]. on: backgrounds it must contrast with.
const ALL = ['page', 'card', 'field', 'tonal'];
const ROLES = [
	{ name: 'accent', color: 'primary', prefer: [700, 300], need: TEXT, on: ALL }, // selected tab, active nav
	{ name: 'accent-icon', color: 'primary', prefer: [600, 400], need: ICON, on: ALL }, // icon-only buttons, tab underline, rings
	{ name: 'muted', color: 'surface', prefer: [700, 300], need: TEXT, on: ALL }, // dates, hints, counts
	{ name: 'danger', color: 'error', prefer: [700, 300], need: TEXT, on: ALL }, // error messages
	...['surface', 'primary', 'secondary', 'tertiary', 'success', 'warning', 'error'].map(
		(color) => ({ name: `tint-${color}`, color, prefer: [600, 400], need: ICON, on: ALL })
	) // status / priority icons
];
// Text on a filled background: the background stays the theme's color, the text adapts.
const FILLS = [
	{ name: 'on-accent', bg: ['primary-500', 'primary-500'], color: 'primary', contrastOf: 500 },
	{ name: 'on-danger', bg: ['error-500', 'error-500'], color: 'error', contrastOf: 500 },
	{ name: 'accent-soft', bg: ['primary-50', 'primary-950'], color: 'primary' }
];

// ---- Color math (OKLCH -> sRGB luminance) ---------------------------------------------
function parseOklch(str) {
	const m = /^oklch\((.*)\)$/.exec(str.trim());
	if (!m) throw new Error(`Can't read color "${str}"`);
	const [l, c, h] = m[1].split('/')[0].trim().split(/\s+/);
	const num = (t, pct) =>
		t === 'none' ? 0 : t.endsWith('%') ? parseFloat(t) * pct : parseFloat(t.replace('deg', ''));
	return { l: num(l, 0.01), c: num(c, 0.004), h: num(h, 1) };
}

function toLinearRgb({ l, c, h }) {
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

const inGamut = (col) => toLinearRgb(col).every((v) => v >= -1e-4 && v <= 1 + 1e-4);

function luminance(col) {
	const [r, g, b] = toLinearRgb(col).map((v) => Math.min(1, Math.max(0, v)));
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function ratio(a, b) {
	const [x, y] = [luminance(a), luminance(b)];
	return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

// color-mix(in oklab, fg t%, bg): how preset-tonal paints its background
function mix(fg, bg, t) {
	const lab = ({ l, c, h }) => [
		l,
		c * Math.cos((h * Math.PI) / 180),
		c * Math.sin((h * Math.PI) / 180)
	];
	const [p, q] = [lab(fg), lab(bg)];
	const [l, a, b] = p.map((v, i) => v * t + q[i] * (1 - t));
	return { l, c: Math.hypot(a, b), h: (Math.atan2(b, a) * 180) / Math.PI };
}

// Same hue, new lightness; chroma reduced only as far as needed to stay displayable
function atLightness(col, l) {
	let [lo, hi] = [0, col.c];
	if (inGamut({ ...col, l })) return { ...col, l };
	for (let i = 0; i < 30; i++) {
		const mid = (lo + hi) / 2;
		if (inGamut({ l, c: mid, h: col.h })) lo = mid;
		else hi = mid;
	}
	return { l, c: lo, h: col.h };
}

const fmt = ({ l, c, h }) => `oklch(${(l * 100).toFixed(2)}% ${c.toFixed(4)} ${h.toFixed(2)})`;

// ---- Reading themes -------------------------------------------------------------------
function loadTheme(id) {
	const custom = THEMES.find((t) => t.id === id)?.custom;
	const css = readFileSync(`${custom ? CUSTOM_DIR : THEME_DIR}${id}.css`, 'utf8');
	const vars = Object.fromEntries(
		[...css.matchAll(/--([\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()])
	);
	const raw = (name) => {
		let v = vars[name];
		for (let ref; (ref = /^var\(--([\w-]+)\)$/.exec(v ?? ''));) v = vars[ref[1]];
		if (v === undefined) throw new Error(`${id}: --${name} not found`);
		return v;
	};
	return { raw, color: (name) => parseOklch(raw(name)) };
}

const SHADES = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];

function backgrounds(t, light) {
	const pair = (a, b) => t.color(`color-${light ? a : b}`);
	const field = pair('surface-50', 'surface-950');
	return {
		page: t.color(`color-root-bg-${light ? 'light' : 'dark'}`),
		card: pair('surface-100', 'surface-900'),
		field,
		tonal: mix(pair('surface-950', 'surface-50'), field, 0.1)
	};
}

// The shade (or computed color) for one role in one mode, plus whether it was computed
function pick(t, color, prefer, need, bgs, light) {
	const worst = (col) => Math.min(...bgs.map((bg) => ratio(col, bg)));
	// Step from the preferred shade toward more contrast: darker in light mode, lighter in dark.
	const start = SHADES.indexOf(prefer);
	const path = light ? SHADES.slice(start) : SHADES.slice(0, start + 1).reverse();
	for (const shade of path) {
		if (worst(t.color(`color-${color}-${shade}`)) >= need) {
			return { value: `var(--color-${color}-${shade})`, computed: false };
		}
	}
	// No shade passes: move the preferred shade's lightness until it does.
	const base = t.color(`color-${color}-${prefer}`);
	let [lo, hi] = light ? [0, base.l] : [base.l, 1];
	const extreme = light ? lo : hi;
	// Aim a little past the line, unless even black/white can only just make it.
	const target = worst(atLightness(base, extreme)) >= need + MARGIN ? need + MARGIN : need;
	const passes = (l) => worst(atLightness(base, l)) >= target;
	if (!passes(extreme)) {
		throw new Error(`${color}: even ${light ? 'black' : 'white'} can't reach ${need}:1 here`);
	}
	// Binary search for the passing lightness nearest the original, so it changes as little
	// as possible. Darkening: passing values are below it (keep lo passing). Lightening: above.
	for (let i = 0; i < 30; i++) {
		const mid = (lo + hi) / 2;
		if (light) {
			if (passes(mid)) lo = mid;
			else hi = mid;
		} else if (passes(mid)) hi = mid;
		else lo = mid;
	}
	return { value: fmt(atLightness(base, light ? lo : hi)), computed: true };
}

// Text color for a filled background: the theme's own contrast color if it passes,
// else the darkest/lightest surface, else a shade (or computed shade) of the fill's own hue.
function pickOn(t, fill, light) {
	const bg = t.color(`color-${light ? fill.bg[0] : fill.bg[1]}`);
	if (fill.contrastOf) {
		const own = `color-${fill.color}-contrast-${fill.contrastOf}`;
		if (ratio(t.color(own), bg) >= TEXT) return { value: `var(--${own})`, computed: false };
		for (const s of ['surface-950', 'surface-50']) {
			if (ratio(t.color(`color-${s}`), bg) >= TEXT)
				return { value: `var(--color-${s})`, computed: false };
		}
	}
	// A shade of the fill's own color, dark on light fills and light on dark ones
	// (decided by contrast, not by mode: Reign's "dark" lime is still light).
	const darkText = ratio({ l: 0, c: 0, h: 0 }, bg) >= ratio({ l: 1, c: 0, h: 0 }, bg);
	return pick(t, fill.color, darkText ? 950 : 50, TEXT, [bg], darkText);
}

// ---- Build ----------------------------------------------------------------------------
function build() {
	const notes = [];
	const blocks = THEMES.map(({ id }) => {
		const t = loadTheme(id);
		const lines = [];
		for (const light of [true, false]) {
			const mode = light ? 'light' : 'dark';
			const bgs = backgrounds(t, light);
			const emit = (name, { value, computed }) => {
				lines.push(`\t--tc-${name}-${mode}: ${value};`);
				if (computed) notes.push(`${id} ${mode}: ${name} computed (no shade passes)`);
			};
			for (const r of ROLES) {
				emit(
					r.name,
					pick(
						t,
						r.color,
						r.prefer[light ? 0 : 1],
						r.need,
						r.on.map((b) => bgs[b]),
						light
					)
				);
			}
			for (const f of FILLS) emit(f.name, pickOn(t, f, light));
			// Body text: keep the theme's own unless it fails on page/card.
			const own = t.color(`typo-base--color-${mode}`);
			if (Math.min(ratio(own, bgs.page), ratio(own, bgs.card)) < TEXT) {
				const body = pick(
					t,
					'surface',
					light ? 950 : 50,
					TEXT,
					[bgs.page, bgs.card, bgs.field],
					light
				);
				lines.push(`\t--typo-base--color-${mode}: ${body.value};`);
				notes.push(`${id} ${mode}: body text replaced (theme's own fails)`);
			}
		}
		return `[data-theme='${id}'] {\n${lines.join('\n')}\n}`;
	});
	const header = `/* GENERATED by scripts/theme-contrast.js: do not edit. Run \`npm run themes:contrast\`.
   Per theme and mode, the shade of each semantic color that meets WCAG AA contrast.
   Used by the text-accent / preset-accent / text-tint-* utilities in layout.css. */\n\n`;
	return { css: header + blocks.join('\n\n') + '\n', notes };
}

const { css, notes } = build();
if (process.argv.includes('--check')) {
	let current = '';
	try {
		current = readFileSync(OUT, 'utf8');
	} catch {
		/* missing counts as out of date */
	}
	if (current !== css) {
		console.error('theme-contrast.css is out of date. Run `npm run themes:contrast`.');
		process.exit(1);
	}
	console.log(`Theme contrast OK for ${THEMES.length} themes.`);
} else {
	writeFileSync(OUT, css);
	console.log(`Wrote ${OUT} for ${THEMES.length} themes.`);
	for (const n of notes) console.log(`  note: ${n}`);
}
