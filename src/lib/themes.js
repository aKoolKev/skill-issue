// Every theme in the header's theme picker. Each id is a theme's file name, and each one
// also needs an @import in src/routes/layout.css.
// All chess themes of the app's own (src/lib/custom-themes/, built by scripts/custom-themes.js
// from the recipes there; custom: true). Dropping one is safe: a saved id that's no longer listed falls
// back to DEFAULT_THEME (themeOrDefault).
// best: the mode a theme reads best in ('dark' or 'light'); the picker marks it with a moon
// or sun. Left out = looks good in both.
export const THEMES = [
	{ id: 'grandmaster', label: 'Grandmaster', custom: true },
	{ id: 'walnut', label: 'Walnut', custom: true },
	{ id: 'marble', label: 'Marble', custom: true },
	{ id: 'royal', label: 'Royal', custom: true, best: 'dark' },
	{ id: 'blitz', label: 'Blitz', custom: true, best: 'dark' },
	{ id: 'correspondence', label: 'Correspondence', custom: true, best: 'light' },
	{ id: 'rosewood', label: 'Rosewood', custom: true },
	{ id: 'diagram', label: 'Diagram', custom: true }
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
