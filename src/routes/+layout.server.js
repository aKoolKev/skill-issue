import { themeOrDefault } from '$lib/themes';

export const load = async ({ locals, depends }) => {
	// ThemePicker.svelte re-runs just this load after saving a theme
	depends('app:theme');
	// The link page re-runs this after linking a chess account
	depends('app:me');
	return {
		// Only what the pages show, not the whole auth record, since it's sent with every page
		user: locals.user ? { name: locals.user.name, email: locals.user.email } : null,
		theme: themeOrDefault(locals.profile?.theme),
		username: locals.profile?.username ?? null,
		chessUsername: locals.profile?.chessUsername ?? null
	};
};
