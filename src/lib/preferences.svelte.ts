// The settings on the profile page (Preferences and Accessibility), from the template's "Device
// preferences" recipe. Kept per device in localStorage: how a phone feels and reads can fairly
// differ from a laptop. Read anywhere as `preferences.haptics` etc.; setPreference saves.
// Sounds keep their own switch ($lib/sound.svelte.ts), as do the board colors and pieces
// ($lib/boardTheme.svelte.ts).
//
// Text size, reduced motion and underlined links change the whole page, so they're mirrored onto
// <html> as data attributes (applyPreferences) that layout.css reads. app.html sets them too,
// before the first paint, so the page never draws at the wrong size first.

export const TEXT_SIZES = ['normal', 'large', 'larger'] as const;
export type TextSize = (typeof TEXT_SIZES)[number];

export interface Preferences {
	/** A tick on taps and a buzz for right and wrong answers, on phones that can ($lib/haptics.ts) */
	haptics: boolean;
	/** Bigger text everywhere: 100%, 112.5% or 125% */
	textSize: TextSize;
	/** Stop animations and transitions, even if the device doesn't ask for it */
	reduceMotion: boolean;
	/** Underline links in text, so they don't rely on color alone */
	underlineLinks: boolean;
	/** The a-h / 1-8 along the edges of every board */
	coordinates: boolean;
}

// Also read in src/app.html, before the page draws
const KEY = 'preferences';
const DEFAULTS: Preferences = {
	haptics: true,
	textSize: 'normal',
	reduceMotion: false,
	underlineLinks: false,
	coordinates: true
};

const bool = (value: unknown, fallback: boolean) => (typeof value === 'boolean' ? value : fallback);

/** Saved preferences, with defaults for anything missing or unreadable (or blocked storage) */
function load(): Preferences {
	if (typeof localStorage === 'undefined') return { ...DEFAULTS };
	try {
		const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}');
		return {
			haptics: bool(saved.haptics, DEFAULTS.haptics),
			textSize: TEXT_SIZES.includes(saved.textSize) ? saved.textSize : DEFAULTS.textSize,
			reduceMotion: bool(saved.reduceMotion, DEFAULTS.reduceMotion),
			underlineLinks: bool(saved.underlineLinks, DEFAULTS.underlineLinks),
			coordinates: bool(saved.coordinates, DEFAULTS.coordinates)
		};
	} catch {
		return { ...DEFAULTS };
	}
}

export const preferences = $state<Preferences>(load());

/** Change one preference, save it on this device and apply it */
export function setPreference<K extends keyof Preferences>(key: K, value: Preferences[K]) {
	preferences[key] = value;
	try {
		localStorage.setItem(KEY, JSON.stringify(preferences));
	} catch {
		// Can't save (private window): it still applies until the page closes
	}
	applyPreferences();
}

/** Mirrors the page-wide ones onto <html> for layout.css (run by the root layout and on change) */
export function applyPreferences() {
	if (typeof document === 'undefined') return;
	const html = document.documentElement.dataset;
	const set = (name: string, value: string | false) => {
		if (value) html[name] = value;
		else delete html[name];
	};
	set('text', preferences.textSize !== 'normal' && preferences.textSize);
	set('motion', preferences.reduceMotion && 'reduce');
	set('links', preferences.underlineLinks && 'underline');
	set('haptics', !preferences.haptics && 'off');
}

/** Whether to skip motion: asked for here, or by the device */
export const motionReduced = () =>
	preferences.reduceMotion ||
	(typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches);
