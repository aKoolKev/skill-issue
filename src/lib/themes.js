// Every theme in the header's theme picker. Each id is a theme's file name, and each one
// also needs an @import in src/routes/layout.css.
// custom: the app's own themes (src/lib/custom-themes/, built by scripts/custom-themes.js
// from the recipes there), shown first as "Signature". The rest are a short pick of Skeleton's
// built-ins, shown as "Classic". Dropping one is safe: a saved id that's no longer listed falls
// back to DEFAULT_THEME (themeOrDefault).
// best: the mode a theme reads best in ('dark' or 'light'); the picker marks it with a moon
// or sun. Left out = looks good in both.
export const THEMES = [
	{ id: 'grandmaster', label: 'Grandmaster', custom: true },
	{ id: 'staunton', label: 'Staunton', custom: true },
	{ id: 'typewriter', label: 'Typewriter', custom: true, best: 'light' },
	{ id: 'paper', label: 'Paper', custom: true, best: 'light' },
	{ id: 'brutal', label: 'Brutal', custom: true, best: 'light' },
	{ id: 'clay', label: 'Clay', custom: true, best: 'light' },
	{ id: 'mono', label: 'Mono', custom: true },
	{ id: 'abyss', label: 'Abyss', custom: true, best: 'dark' },
	{ id: 'library', label: 'Library', custom: true, best: 'dark' },
	{ id: 'sakura', label: 'Sakura', custom: true, best: 'dark' },
	{ id: 'phantom', label: 'Phantom', custom: true, best: 'dark' },
	{ id: 'cerberus', label: 'Cerberus', best: 'light' },
	{ id: 'mona', label: 'Mona', best: 'light' },
	{ id: 'rosepine', label: 'Rosé Pine', best: 'light' },
	{ id: 'catppuccin', label: 'Catppuccin', best: 'dark' },
	{ id: 'hamlindigo', label: 'Hamlindigo', best: 'dark' },
	{ id: 'seafoam', label: 'Seafoam', best: 'dark' },
	{ id: 'vintage', label: 'Vintage', best: 'dark' }
];

// Signed-out visitors, and anyone who hasn't picked one
export const DEFAULT_THEME = 'grandmaster';

/** @param {unknown} id */
export function isTheme(id) {
	return THEMES.some((theme) => theme.id === id);
}

/**
 * The theme to show, falling back to the default for null or a theme that's
 * since been removed from the list.
 *
 * @param {string | null | undefined} id
 */
export function themeOrDefault(id) {
	return isTheme(id) ? /** @type {string} */ (id) : DEFAULT_THEME;
}
