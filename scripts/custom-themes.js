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
const DIDONE = `Didot, 'Bodoni 72', 'Bodoni MT', 'Iowan Old Style', ui-serif, Georgia, serif`;
const ROUNDED = `ui-rounded, 'SF Pro Rounded', 'Nunito', system-ui, sans-serif`;
const GEOMETRIC = `Futura, 'Avenir Next', Avenir, 'Century Gothic', system-ui, sans-serif`;
const HUMANIST = `Optima, Candara, 'Segoe UI', 'Gill Sans', system-ui, sans-serif`;
const MONO = `ui-monospace, 'SF Mono', Menlo, Consolas, 'Courier New', monospace`;
const POSTER = `Impact, 'Arial Black', 'Helvetica Neue Condensed Black', system-ui, sans-serif`;
const GROOVY = `'Cooper Black', 'Recoleta', 'Iowan Old Style', ui-serif, Georgia, serif`;
const SYSTEM = `system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif`;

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
		id: 'forest',
		label: 'Forest',
		// The default. A walk in old woods: moss and fern greens on pale lichen by day, a dark
		// pine floor by night, bark brown for the third color. Calm humanist headings
		surface: { h: 120, c: [0.016, 0.012], void: true },
		primary: { h: 145, c: 0.1 },
		secondary: { h: 105, c: 0.1 },
		tertiary: { h: 50, c: 0.08 },
		success: { h: 145, c: 0.12 },
		warning: { h: 75, c: 0.13 },
		error: { h: 25, c: 0.17 },
		vars: {
			'typo-heading--font-family': HUMANIST,
			'typo-heading--font-weight': '600',
			'radius-base': '0.625rem',
			'radius-container': '1rem'
		}
	},
	{
		id: 'nebula',
		label: 'Nebula',
		// Deep space: a violet-black sky, magenta gas clouds and cyan starlight. Wide geometric
		// headings like a mission patch
		surface: { h: 285, c: [0.018, 0.03], void: true },
		primary: { h: 320, c: 0.17 },
		secondary: { h: 205, c: 0.12 },
		tertiary: { h: 270, c: 0.14 },
		success: { h: 160, c: 0.13 },
		warning: { h: 80, c: 0.14 },
		error: { h: 15, c: 0.18 },
		vars: {
			'typo-heading--font-family': GEOMETRIC,
			'typo-heading--font-weight': '600',
			'typo-heading--letter-spacing': '0.04em',
			'radius-base': '0.5rem',
			'radius-container': '1rem'
		}
	},
	{
		id: 'arcade',
		label: 'Arcade',
		// An 80s arcade cabinet: hot pink and cyan neon on purple-black, a yellow coin light,
		// square pixels for corners and terminal type for headings
		surface: { h: 300, c: [0.02, 0.035], void: true },
		primary: { h: 350, c: 0.2 },
		secondary: { h: 195, c: 0.14 },
		tertiary: { h: 95, c: 0.16, l: BRIGHT },
		success: { h: 150, c: 0.16 },
		warning: { h: 85, c: 0.16 },
		error: { h: 20, c: 0.2 },
		vars: {
			'typo-heading--font-family': MONO,
			'typo-heading--font-weight': '800',
			'typo-heading--letter-spacing': '-0.01em',
			'radius-base': '0',
			'radius-container': '0'
		}
	},
	{
		id: 'matcha',
		label: 'Matcha',
		// A tea house: whisked matcha green on rice-paper cream, red bean and roasted hojicha.
		// Soft rounded type and soft corners
		surface: { h: 100, c: [0.022, 0.014], deep: true },
		primary: { h: 128, c: 0.11 },
		secondary: { h: 20, c: 0.09 },
		tertiary: { h: 65, c: 0.08 },
		success: { h: 140, c: 0.12 },
		warning: { h: 75, c: 0.13 },
		error: { h: 25, c: 0.16 },
		vars: {
			'typo-heading--font-family': ROUNDED,
			'typo-base--font-family': ROUNDED,
			'typo-heading--font-weight': '700',
			'radius-base': '0.875rem',
			'radius-container': '1.5rem'
		}
	},
	{
		id: 'bauhaus',
		label: 'Bauhaus',
		// A 1920s design school poster: primary blue, red and yellow on off-white paper, heavy
		// geometric type, no rounded corners, ink outlines and hard shadows
		surface: { h: 90, c: [0.012, 0.008] },
		primary: { h: 260, c: 0.17 },
		secondary: { h: 27, c: 0.19 },
		tertiary: { h: 92, c: 0.17, l: BRIGHT },
		success: { h: 150, c: 0.13 },
		warning: { h: 75, c: 0.15 },
		error: { h: 27, c: 0.19 },
		vars: {
			'typo-heading--font-family': GEOMETRIC,
			'typo-heading--font-weight': '800',
			'typo-heading--letter-spacing': '-0.02em',
			'radius-base': '0',
			'radius-container': '0'
		}
	},
	{
		id: 'manuscript',
		label: 'Manuscript',
		// An illuminated book: parchment, iron-gall ink, vermilion rubrics, gold leaf and lapis
		// blue. Fine high-contrast serif for the headings, a book serif for the text
		surface: { h: 78, c: [0.035, 0.02], deep: true },
		primary: { h: 30, c: 0.15 },
		secondary: { h: 85, c: 0.12 },
		tertiary: { h: 255, c: 0.12 },
		success: { h: 140, c: 0.11 },
		warning: { h: 75, c: 0.13 },
		error: { h: 25, c: 0.17 },
		vars: {
			'typo-heading--font-family': DIDONE,
			'typo-base--font-family': SERIF,
			'typo-heading--font-weight': '700',
			'radius-base': '0.125rem',
			'radius-container': '0.25rem'
		}
	},
	{
		id: 'reef',
		label: 'Reef',
		// A coral reef in shallow water: sea teal, coral pink and sunlit sand, rounded like
		// pebbles worn by the tide
		surface: { h: 200, c: [0.018, 0.02], deep: true },
		primary: { h: 190, c: 0.11 },
		secondary: { h: 32, c: 0.15 },
		tertiary: { h: 85, c: 0.1 },
		success: { h: 160, c: 0.12 },
		warning: { h: 75, c: 0.13 },
		error: { h: 20, c: 0.17 },
		vars: {
			'typo-heading--font-family': ROUNDED,
			'typo-heading--font-weight': '800',
			'radius-base': '0.75rem',
			'radius-container': '1.25rem'
		}
	},
	{
		id: 'paper',
		label: 'Paper',
		// Clean: white paper and black ink, one blue for what you can press. Nothing else
		surface: { h: 250, c: [0.002, 0.004] },
		primary: { h: 255, c: 0.15 },
		secondary: { h: 250, c: 0.02 },
		tertiary: { h: 250, c: 0.04 },
		success: { h: 150, c: 0.12 },
		warning: { h: 75, c: 0.13 },
		error: { h: 25, c: 0.17 },
		vars: {
			'typo-heading--font-family': SYSTEM,
			'typo-base--font-family': SYSTEM,
			'typo-heading--font-weight': '650',
			'typo-heading--letter-spacing': '-0.02em',
			'radius-base': '0.375rem',
			'radius-container': '0.5rem'
		}
	},
	{
		id: 'slate',
		label: 'Slate',
		// Functional: a cool grey tool, a clear blue, compact corners, like a well made dashboard
		surface: { h: 255, c: [0.01, 0.014] },
		primary: { h: 250, c: 0.14 },
		secondary: { h: 200, c: 0.08 },
		tertiary: { h: 280, c: 0.08 },
		success: { h: 150, c: 0.12 },
		warning: { h: 75, c: 0.13 },
		error: { h: 25, c: 0.17 },
		vars: {
			'typo-heading--font-family': SYSTEM,
			'typo-base--font-family': SYSTEM,
			'typo-heading--font-weight': '600',
			'radius-base': '0.375rem',
			'radius-container': '0.625rem'
		}
	},
	{
		id: 'tournament',
		label: 'Tournament',
		// Serious: a federation hall. Navy and white with a gold medal, headings in spaced capitals
		surface: { h: 255, c: [0.012, 0.02], deep: true },
		primary: { h: 262, c: 0.13 },
		secondary: { h: 85, c: 0.12 },
		tertiary: { h: 20, c: 0.12 },
		success: { h: 150, c: 0.12 },
		warning: { h: 75, c: 0.13 },
		error: { h: 25, c: 0.17 },
		vars: {
			'typo-heading--font-family': SERIF,
			'typo-heading--font-weight': '700',
			'typo-heading--letter-spacing': '0.01em',
			'radius-base': '0.25rem',
			'radius-container': '0.375rem'
		}
	},
	{
		id: 'noir',
		label: 'Noir',
		// Film noir: black and white, smoke and a red lipstick accent. Grainy, high contrast
		surface: { h: 0, c: [0, 0], void: true },
		primary: { h: 20, c: 0.17 },
		secondary: { h: 0, c: 0.0 },
		tertiary: { h: 60, c: 0.04 },
		success: { h: 150, c: 0.12 },
		warning: { h: 75, c: 0.13 },
		error: { h: 25, c: 0.17 },
		vars: {
			'typo-heading--font-family': DIDONE,
			'typo-heading--font-weight': '700',
			'typo-heading--letter-spacing': '0.06em',
			'radius-base': '0',
			'radius-container': '0.125rem'
		}
	},
	{
		id: 'terminal',
		label: 'Terminal',
		// A hacker's terminal: phosphor green on black glass, monospace everything
		surface: { h: 150, c: [0.012, 0.025], void: true },
		primary: { h: 145, c: 0.19 },
		secondary: { h: 95, c: 0.14, l: BRIGHT },
		tertiary: { h: 190, c: 0.1 },
		success: { h: 150, c: 0.12 },
		warning: { h: 75, c: 0.13 },
		error: { h: 25, c: 0.17 },
		vars: {
			'typo-heading--font-family': MONO,
			'typo-base--font-family': MONO,
			'typo-heading--font-weight': '700',
			'radius-base': '0',
			'radius-container': '0'
		}
	},
	{
		id: 'vaporwave',
		label: 'Vaporwave',
		// A 90s mall at sunset: pastel pink, sea teal and lavender, wide spaced headings
		surface: { h: 300, c: [0.025, 0.03] },
		primary: { h: 345, c: 0.15 },
		secondary: { h: 190, c: 0.1 },
		tertiary: { h: 285, c: 0.12 },
		success: { h: 150, c: 0.12 },
		warning: { h: 75, c: 0.13 },
		error: { h: 25, c: 0.17 },
		vars: {
			'typo-heading--font-family': GEOMETRIC,
			'typo-heading--font-weight': '500',
			'typo-heading--letter-spacing': '0.14em',
			'radius-base': '0.25rem',
			'radius-container': '0.5rem'
		}
	},
	{
		id: 'comic',
		label: 'Comic',
		// A comic book: halftone dots, red and yellow ink, heavy outlines and punchy capitals
		surface: { h: 90, c: [0.025, 0.012] },
		primary: { h: 25, c: 0.19 },
		secondary: { h: 95, c: 0.17, l: BRIGHT },
		tertiary: { h: 255, c: 0.15 },
		success: { h: 150, c: 0.12 },
		warning: { h: 75, c: 0.13 },
		error: { h: 25, c: 0.17 },
		vars: {
			'typo-heading--font-family': POSTER,
			'typo-heading--font-weight': '400',
			'typo-heading--letter-spacing': '0.02em',
			'radius-base': '0.375rem',
			'radius-container': '0.5rem'
		}
	},
	{
		id: 'bubblegum',
		label: 'Bubblegum',
		// Bubblegum: candy pink and baby blue, round and glossy, blowing bubbles
		surface: { h: 350, c: [0.025, 0.02] },
		primary: { h: 350, c: 0.15 },
		secondary: { h: 225, c: 0.11 },
		tertiary: { h: 295, c: 0.11 },
		success: { h: 150, c: 0.12 },
		warning: { h: 75, c: 0.13 },
		error: { h: 25, c: 0.17 },
		vars: {
			'typo-heading--font-family': ROUNDED,
			'typo-base--font-family': ROUNDED,
			'typo-heading--font-weight': '800',
			'radius-base': '1rem',
			'radius-container': '1.75rem'
		}
	},
	{
		id: 'picnic',
		label: 'Picnic',
		// A picnic: a checked tablecloth (a board of its own), tomato red, grass green and bread
		surface: { h: 70, c: [0.02, 0.014], deep: true },
		primary: { h: 27, c: 0.17 },
		secondary: { h: 140, c: 0.12 },
		tertiary: { h: 75, c: 0.1 },
		success: { h: 150, c: 0.12 },
		warning: { h: 75, c: 0.13 },
		error: { h: 25, c: 0.17 },
		vars: {
			'typo-heading--font-family': ROUNDED,
			'typo-heading--font-weight': '800',
			'radius-base': '0.625rem',
			'radius-container': '1rem'
		}
	},
	{
		id: 'duck',
		label: 'Rubber Duck',
		// A rubber duck in the bath: duck yellow, bath-water blue, an orange beak and bubbles
		surface: { h: 95, c: [0.035, 0.018] },
		primary: { h: 235, c: 0.13 },
		secondary: { h: 92, c: 0.17, l: BRIGHT },
		tertiary: { h: 50, c: 0.16 },
		success: { h: 150, c: 0.12 },
		warning: { h: 75, c: 0.13 },
		error: { h: 25, c: 0.17 },
		vars: {
			'typo-heading--font-family': ROUNDED,
			'typo-base--font-family': ROUNDED,
			'typo-heading--font-weight': '800',
			'radius-base': '1rem',
			'radius-container': '1.5rem'
		}
	},
	{
		id: 'editorial',
		label: 'Editorial',
		// Award-winning editorial sites: warm off-white and black ink, one international orange, big serif headlines and hairline rules
		surface: { h: 95, c: [0.006, 0.004] },
		primary: { h: 38, c: 0.2 },
		secondary: { h: 0, c: 0.0 },
		tertiary: { h: 250, c: 0.05 },
		success: { h: 150, c: 0.12 },
		warning: { h: 75, c: 0.13 },
		error: { h: 25, c: 0.17 },
		vars: {
			'typo-heading--font-family': DIDONE,
			'typo-heading--font-weight': '700',
			'typo-heading--letter-spacing': '-0.03em',
			'typo-base--font-family': SYSTEM,
			'radius-base': '0',
			'radius-container': '0'
		}
	},
	{
		id: 'mocha',
		label: 'Mocha',
		// A café in Pantone's colour of the year 2025, Mocha Mousse: cocoa, caramel and steamed milk
		surface: { h: 55, c: [0.022, 0.016], deep: true },
		primary: { h: 45, c: 0.08 },
		secondary: { h: 75, c: 0.09 },
		tertiary: { h: 15, c: 0.08 },
		success: { h: 150, c: 0.12 },
		warning: { h: 75, c: 0.13 },
		error: { h: 25, c: 0.17 },
		vars: {
			'typo-heading--font-family': HUMANIST,
			'typo-heading--font-weight': '700',
			'radius-base': '0.75rem',
			'radius-container': '1.25rem'
		}
	},
	{
		id: 'fjord',
		label: 'Fjord',
		// Arctic calm, after the much-loved Nord editor palette: polar night, snow, frost blues and soft aurora colours
		surface: { h: 262, c: [0.012, 0.022] },
		primary: { h: 225, c: 0.08 },
		secondary: { h: 200, c: 0.06 },
		tertiary: { h: 330, c: 0.06 },
		success: { h: 130, c: 0.08 },
		warning: { h: 85, c: 0.1 },
		error: { h: 20, c: 0.11 },
		vars: {
			'typo-heading--font-family': SYSTEM,
			'typo-base--font-family': SYSTEM,
			'typo-heading--font-weight': '600',
			'radius-base': '0.5rem',
			'radius-container': '0.75rem'
		}
	},
	{
		id: 'dusk',
		label: 'Dusk Rose',
		// Soho at dusk, after the Rosé Pine editor palette: muted rose, pine and iris over a deep violet night
		surface: { h: 295, c: [0.014, 0.03], void: true },
		primary: { h: 15, c: 0.09 },
		secondary: { h: 220, c: 0.07 },
		tertiary: { h: 300, c: 0.1 },
		success: { h: 200, c: 0.07 },
		warning: { h: 70, c: 0.11 },
		error: { h: 0, c: 0.13 },
		vars: {
			'typo-heading--font-family': HUMANIST,
			'typo-heading--font-weight': '600',
			'radius-base': '0.75rem',
			'radius-container': '1rem'
		}
	},
	{
		id: 'groove',
		label: 'Groove',
		// Retro 70s warmth, after the Gruvbox editor palette: cream, burnt orange, mustard and avocado
		surface: { h: 85, c: [0.045, 0.01], deep: true },
		primary: { h: 50, c: 0.16 },
		secondary: { h: 85, c: 0.14 },
		tertiary: { h: 165, c: 0.07 },
		success: { h: 110, c: 0.14 },
		warning: { h: 80, c: 0.14 },
		error: { h: 28, c: 0.18 },
		vars: {
			'typo-heading--font-family': GROOVY,
			'typo-heading--font-weight': '700',
			'radius-base': '0.5rem',
			'radius-container': '0.875rem'
		}
	},
	{
		id: 'vampire',
		label: 'Vampire',
		// A gothic night, after the Dracula editor palette: purple, fang pink and potion green on dark velvet
		surface: { h: 278, c: [0.016, 0.03], void: true },
		primary: { h: 300, c: 0.15 },
		secondary: { h: 345, c: 0.16 },
		tertiary: { h: 145, c: 0.18, l: BRIGHT },
		success: { h: 145, c: 0.17 },
		warning: { h: 75, c: 0.14 },
		error: { h: 22, c: 0.19 },
		vars: {
			'typo-heading--font-family': DIDONE,
			'typo-heading--font-weight': '700',
			'radius-base': '0.5rem',
			'radius-container': '0.875rem'
		}
	},
	{
		id: 'neoncity',
		label: 'Neon City',
		// Rain on a city at night, after the Tokyo Night editor palette: storm blue, neon magenta and cyan
		surface: { h: 272, c: [0.014, 0.035], void: true },
		primary: { h: 265, c: 0.14 },
		secondary: { h: 225, c: 0.11 },
		tertiary: { h: 300, c: 0.13 },
		success: { h: 130, c: 0.14 },
		warning: { h: 55, c: 0.15 },
		error: { h: 10, c: 0.17 },
		vars: {
			'typo-heading--font-family': GEOMETRIC,
			'typo-heading--font-weight': '600',
			'typo-heading--letter-spacing': '0.02em',
			'radius-base': '0.5rem',
			'radius-container': '0.875rem'
		}
	},
	{
		id: 'y2k',
		label: 'Y2K',
		// The year 2000 again: chrome, iridescent pastels, hot pink, lime and sky blue, bubbly type
		surface: { h: 270, c: [0.018, 0.025] },
		primary: { h: 335, c: 0.19 },
		secondary: { h: 128, c: 0.19, l: BRIGHT },
		tertiary: { h: 220, c: 0.13 },
		success: { h: 150, c: 0.12 },
		warning: { h: 75, c: 0.13 },
		error: { h: 25, c: 0.17 },
		vars: {
			'typo-heading--font-family': ROUNDED,
			'typo-heading--font-weight': '900',
			'typo-heading--letter-spacing': '-0.02em',
			'radius-base': '1rem',
			'radius-container': '1.5rem'
		}
	}
];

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
// The same themes in both lists (the picker's order is themes.js's, so order doesn't matter here)
const listed = THEMES.filter((t) => t.custom)
	.map((t) => t.id)
	.sort();
const built = CUSTOM_THEMES.map((t) => t.id).sort();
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
