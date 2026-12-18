// Pins: put the things you use most first on a page (Tools, Library topics and openings, Notebook
// studies). Each page has a scope; a scope's pins are ids in the order you arranged them. Saved
// on the device and, signed in, on the account ($lib/pins.svelte.ts, /api/pins); the copy
// changed last wins.

export type PinScope = 'tools' | 'topics' | 'openings' | 'studies';
export const PIN_SCOPES: PinScope[] = ['tools', 'topics', 'openings', 'studies'];

export interface Pins {
	scopes: Partial<Record<PinScope, string[]>>;
	/** When they last changed (ms), to pick a winner between device and account */
	updated: number;
}

export const emptyPins = (): Pins => ({ scopes: {}, updated: 0 });

/** Pin it at the end, or unpin it */
export function togglePin(list: string[], id: string): string[] {
	return list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
}

/** Move a pinned id one place earlier (-1) or later (+1) */
export function movePin(list: string[], id: string, by: -1 | 1): string[] {
	const i = list.indexOf(id);
	const j = i + by;
	if (i < 0 || j < 0 || j >= list.length) return list;
	const next = [...list];
	[next[i], next[j]] = [next[j], next[i]];
	return next;
}

/** Pinned items first, in pin order; the rest keep their own order */
export function pinnedFirst<T>(items: T[], pins: string[], id: (item: T) => string) {
	const byId = new Map(items.map((item) => [id(item), item]));
	const pinned = pins.flatMap((p) => (byId.has(p) ? [byId.get(p) as T] : []));
	const rest = items.filter((item) => !pins.includes(id(item)));
	return { pinned, rest };
}

export function isPins(value: unknown): value is Pins {
	if (!value || typeof value !== 'object') return false;
	const v = value as Pins;
	if (typeof v.updated !== 'number' || !v.scopes || typeof v.scopes !== 'object') return false;
	return Object.entries(v.scopes).every(
		([scope, list]) =>
			PIN_SCOPES.includes(scope as PinScope) &&
			Array.isArray(list) &&
			list.length <= 200 &&
			list.every((x) => typeof x === 'string' && x.length <= 200)
	);
}

/** The copy changed last wins */
export const mergePins = (a: Pins, b: Pins): Pins => (b.updated > a.updated ? b : a);
