import { resolve } from '$app/paths';
import { CircleUserRound, House, Library, LogIn, Swords } from '@lucide/svelte';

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
}

/** Tabs for the current user; the signed-in tabs become Sign in when signed out. `me` is the
 *  chess.com player they marked as themselves, which gets its own tab. */
export function navLinks(signedIn: boolean, me?: string | null): NavLink[] {
	// Searching a player and the library work signed out too, so they're tabs either way
	const open = [
		{ label: 'Home', href: resolve('/'), icon: House },
		{ label: 'Library', href: resolve('/library'), icon: Library }
	];
	if (!signedIn) return [...open, { label: 'Sign in', href: resolve('/login'), icon: LogIn }];
	const mine = me
		? [{ label: 'My games', href: resolve('/u/[username]/today', { username: me }), icon: Swords }]
		: [];
	return [
		...open,
		...mine,
		{ label: 'Profile', href: resolve('/profile'), icon: CircleUserRound, avatar: true }
	];
}

/** Whether a tab matches the current page. "/" must match exactly, since every path
 *  starts with it; other tabs also match their sub-paths. */
export function isActive(href: string, pathname: string) {
	if (href === resolve('/')) return pathname === href;
	return pathname === href || pathname.startsWith(href + '/');
}
