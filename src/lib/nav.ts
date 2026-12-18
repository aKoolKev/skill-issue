import { resolve } from '$app/paths';
import {
	CircleUserRound,
	House,
	Library,
	LogIn,
	NotebookText,
	Swords,
	Wrench
} from '@lucide/svelte';

// The app's main destinations, shared by the mobile bottom bar and the desktop
// header so both always show the same tabs. Plain functions: each component keeps
// its own $derived, so reactivity stays in the component.
// Add the app's own tabs to the signed-in list. Phones fit 5 tabs; mark extras desktopOnly.

export interface NavLink {
	label: string;
	href: ReturnType<typeof resolve>;
	icon: typeof House;
	/** Only in the desktop header, not the phone's bottom bar */
	desktopOnly?: boolean;
	/** Shows the user's profile picture in place of the icon, once there is one (page.data.avatarUrl) */
	avatar?: boolean;
	/** Highlights the tab on every page under this path, when that isn't `href` itself */
	section?: string;
}

/** Tabs for the current user. Signed in, the first is your own games (`me`, the chess account
 *  you linked), or Home, which asks for one; signed out, the Welcome page and Sign in. */
export function navLinks(signedIn: boolean, me?: string | null): NavLink[] {
	const library = { label: 'Library', href: resolve('/library'), icon: Library };
	const tools = { label: 'Tools', href: resolve('/tools'), icon: Wrench };
	// Your own studies: something you come back to, so it has its own tab
	const notebook = { label: 'Notebook', href: resolve('/notebook'), icon: NotebookText };
	if (!signedIn) {
		return [
			{ label: 'Home', href: resolve('/'), icon: House },
			library,
			notebook,
			tools,
			{ label: 'Sign in', href: resolve('/login'), icon: LogIn }
		];
	}
	const mine = me
		? {
				label: 'My games',
				href: resolve('/u/[username]/today', { username: me }),
				icon: Swords,
				section: resolve('/u/[username]', { username: me })
			}
		: { label: 'Home', href: resolve('/'), icon: House };
	return [
		mine,
		library,
		notebook,
		tools,
		{ label: 'Profile', href: resolve('/profile'), icon: CircleUserRound, avatar: true }
	];
}

/** Whether a tab matches the current page. "/" must match exactly, since every path
 *  starts with it; other tabs also match their sub-paths. */
export function isActive(href: string, pathname: string) {
	if (href === resolve('/')) return pathname === href;
	return pathname === href || pathname.startsWith(href + '/');
}
