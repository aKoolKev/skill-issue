// Combining two copies of what's saved about a player (this browser's and the account's, or two
// devices'), so nothing studied on either is lost. Each rule keeps the further-along copy.
import type { Card } from './analysis';
import type { Streak } from './daily';
import type { Progress } from './review';

export interface SavedBlunders {
	cards: Card[];
	/** gameId → number of blunders found, for every game analysed */
	analyzed: Record<string, number>;
}

/** Every card and every game checked, from either copy */
export function mergeBlunders(
	a: SavedBlunders | undefined,
	b: SavedBlunders | undefined
): SavedBlunders | undefined {
	if (!a || !b) return a ?? b;
	const cards = new Map(a.cards.map((card) => [card.id, card]));
	for (const card of b.cards) if (!cards.has(card.id)) cards.set(card.id, card);
	return {
		cards: [...cards.values()].sort((x, y) => y.endTime - x.endTime || x.ply - y.ply),
		analyzed: { ...a.analyzed, ...b.analyzed }
	};
}

/** Per card (or line): the copy answered more times, or on a tie the one due later */
export function mergeProgress(a: Progress | undefined, b: Progress | undefined) {
	if (!a || !b) return a ?? b;
	const out: Progress = { ...a };
	for (const [id, theirs] of Object.entries(b)) {
		const ours = out[id];
		if (!ours || theirs.seen > ours.seen || (theirs.seen === ours.seen && theirs.due > ours.due))
			out[id] = theirs;
	}
	return out;
}

/** The streak with the later last day ("2026-03-14" sorts as a date), or on a tie the longer */
export function mergeStreak(a: Streak | undefined, b: Streak | undefined) {
	if (!a || !b) return a ?? b;
	if (a.last !== b.last) return a.last > b.last ? a : b;
	return a.count >= b.count ? a : b;
}

/** Total XP: the higher, since both copies count up from the same answers */
export function mergeXp(a: number | undefined, b: number | undefined) {
	if (a === undefined || b === undefined) return a ?? b;
	return Math.max(a, b);
}

/**
 * What you were thinking when you played a blunder, written before the engine's answer: card id
 * → the note and when it was last edited. An empty text is a deleted note (kept so the deletion
 * wins a merge too).
 */
export type Notes = Record<string, { text: string; at: number }>;
/** The longest note kept */
export const NOTE_MAX = 500;

/** Per card, the note edited last */
export function mergeNotes(a: Notes | undefined, b: Notes | undefined) {
	if (!a || !b) return a ?? b;
	const out: Notes = { ...a };
	for (const [id, theirs] of Object.entries(b)) {
		if (!out[id] || theirs.at > out[id].at) out[id] = theirs;
	}
	return out;
}

/** The first visit: the earlier one */
export function mergeSince(a: number | undefined, b: number | undefined) {
	if (!a || !b) return a || b;
	return Math.min(a, b);
}
