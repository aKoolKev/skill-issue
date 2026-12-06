import { themeOrDefault } from '$lib/themes';

export const load = async ({ locals, depends }) => {
	// ThemePicker.svelte re-runs just this load after saving a theme
	depends('app:theme');
	return {
		user: locals.user,
		theme: themeOrDefault(locals.profile?.theme),
		username: locals.profile?.username ?? null
	};
};
