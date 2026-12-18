// Every theme in the header's theme picker. Each id is a theme's file name, and each one
// also needs an @import in src/routes/layout.css.
// All themes of the app's own (src/lib/custom-themes/, built by scripts/custom-themes.js
// from the recipes there; custom: true). Dropping one is safe: a saved id that's no longer listed falls
// back to DEFAULT_THEME (themeOrDefault).
// best: the mode a theme reads best in ('dark' or 'light'); the picker marks it with a moon
// or sun. Left out = looks good in both.
// group: where the picker lists it (THEME_GROUPS order)
export const THEME_GROUPS = [
	'Clean & functional',
	'Serious & classic',
	'Nature & calm',
	'Coder favourites',
	'Pop culture',
	'Fun & silly'
];

export const THEMES = [
	{ id: 'forest', label: 'Forest', custom: true, group: 'Clean & functional' },
	{ id: 'paper', label: 'Paper', custom: true, group: 'Clean & functional' },
	{ id: 'slate', label: 'Slate', custom: true, group: 'Clean & functional' },
	{ id: 'editorial', label: 'Editorial', custom: true, best: 'light', group: 'Clean & functional' },
	{
		id: 'manuscript',
		label: 'Manuscript',
		custom: true,
		best: 'light',
		group: 'Serious & classic'
	},
	{ id: 'tournament', label: 'Tournament', custom: true, group: 'Serious & classic' },
	{ id: 'mocha', label: 'Mocha', custom: true, group: 'Serious & classic' },
	{ id: 'matcha', label: 'Matcha', custom: true, group: 'Nature & calm' },
	{ id: 'reef', label: 'Reef', custom: true, group: 'Nature & calm' },
	{ id: 'fjord', label: 'Fjord', custom: true, group: 'Nature & calm' },
	{ id: 'dusk', label: 'Dusk Rose', custom: true, best: 'dark', group: 'Coder favourites' },
	{ id: 'groove', label: 'Groove', custom: true, group: 'Coder favourites' },
	{ id: 'vampire', label: 'Vampire', custom: true, best: 'dark', group: 'Coder favourites' },
	{ id: 'neoncity', label: 'Neon City', custom: true, best: 'dark', group: 'Coder favourites' },
	{ id: 'nebula', label: 'Nebula', custom: true, best: 'dark', group: 'Pop culture' },
	{ id: 'arcade', label: 'Arcade', custom: true, best: 'dark', group: 'Pop culture' },
	{ id: 'terminal', label: 'Terminal', custom: true, best: 'dark', group: 'Pop culture' },
	{ id: 'noir', label: 'Noir', custom: true, best: 'dark', group: 'Pop culture' },
	{ id: 'vaporwave', label: 'Vaporwave', custom: true, group: 'Pop culture' },
	{ id: 'y2k', label: 'Y2K', custom: true, group: 'Pop culture' },
	{ id: 'comic', label: 'Comic', custom: true, best: 'light', group: 'Fun & silly' },
	{ id: 'bauhaus', label: 'Bauhaus', custom: true, best: 'light', group: 'Fun & silly' },
	{ id: 'bubblegum', label: 'Bubblegum', custom: true, group: 'Fun & silly' },
	{ id: 'picnic', label: 'Picnic', custom: true, group: 'Fun & silly' },
	{ id: 'duck', label: 'Rubber Duck', custom: true, group: 'Fun & silly' }
];

// Signed-out visitors, and anyone who hasn't picked one
export const DEFAULT_THEME = 'forest';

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
