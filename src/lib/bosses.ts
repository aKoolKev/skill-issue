// Weakness bosses: each kind of blunder (tactics.ts) with cards is a boss to beat. Its health is
// its cards not learned yet, so learning them does damage, and new blunders of that kind from
// later games heal it: the boss is how you actually play, not a card count.
import type { Card } from './analysis';
import { TOP_BOX, type Progress } from './review';
import { blunderType, type BlunderType } from './tactics';

export interface Boss {
	type: BlunderType;
	/** Its cards */
	total: number;
	/** Health: cards not learned yet */
	health: number;
	defeated: boolean;
}

/** Learned: in the top two boxes, the same line knownCount draws */
const learned = (card: Card, progress: Progress) => (progress[card.id]?.box ?? 0) >= TOP_BOX - 1;

/** Every kind of blunder that has cards, as a boss: the most health first, defeated ones last */
export function bosses(cards: Card[], progress: Progress): Boss[] {
	const byType = new Map<BlunderType, { total: number; health: number }>();
	for (const card of cards) {
		const type = blunderType(card);
		const boss = byType.get(type) ?? { total: 0, health: 0 };
		boss.total += 1;
		if (!learned(card, progress)) boss.health += 1;
		byType.set(type, boss);
	}
	return [...byType.entries()]
		.map(([type, { total, health }]) => ({ type, total, health, defeated: health === 0 }))
		.sort((a, b) => b.health - a.health || b.total - a.total);
}

/**
 * The boss to fight now: the most cards still to learn. Positional ones are skipped, like the
 * top mistake on Blunders: they're too varied to drill as one thing. Null once all are beaten.
 */
export const currentBoss = (all: Boss[]) =>
	all.find((boss) => !boss.defeated && boss.type !== 'positional') ?? null;
