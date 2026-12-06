// Weakness bosses: each kind of blunder (tactics.ts) with cards is a boss to beat. Its HP is the
// right answers its cards still need before they're learned (the top two boxes in review.ts), so
// every right answer is a hit, and a miss, which sends a card back to box 0, heals it. New
// blunders of that kind from later games heal it too: the boss is how you actually play.
import type { Card } from './analysis';
import { TOP_BOX, type Progress } from './review';
import { blunderType, type BlunderType } from './tactics';

/** A card is learned at this box, the same line knownCount draws */
const LEARNED = TOP_BOX - 1;
/** Right answers a new card needs: its first right answer puts it in box 0 */
export const HP_PER_CARD = LEARNED + 1;

export interface Boss {
	type: BlunderType;
	/** Its cards, and how many are learned */
	total: number;
	learned: number;
	/** Right answers still needed, out of the most it could need */
	hp: number;
	maxHp: number;
	defeated: boolean;
}

/** Right answers the card still needs to be learned: 0 once it is */
export function hitsLeft(card: Card, progress: Progress) {
	const box = progress[card.id]?.box ?? -1;
	return Math.max(0, LEARNED - box);
}

/** Every kind of blunder that has cards, as a boss: the most HP first, defeated ones last */
export function bosses(cards: Card[], progress: Progress): Boss[] {
	const byType = new Map<BlunderType, Boss>();
	for (const card of cards) {
		const type = blunderType(card);
		const boss = byType.get(type) ?? {
			type,
			total: 0,
			learned: 0,
			hp: 0,
			maxHp: 0,
			defeated: false
		};
		const hits = hitsLeft(card, progress);
		boss.total += 1;
		boss.maxHp += HP_PER_CARD;
		boss.hp += hits;
		if (!hits) boss.learned += 1;
		byType.set(type, boss);
	}
	return [...byType.values()]
		.map((boss) => ({ ...boss, defeated: boss.hp === 0 }))
		.sort((a, b) => b.hp - a.hp || b.total - a.total);
}

/**
 * The boss to fight now: the most HP. Positional ones are skipped, like the top mistake on
 * Blunders: they're too varied to drill as one thing. Null once all are beaten.
 */
export const currentBoss = (all: Boss[]) =>
	all.find((boss) => !boss.defeated && boss.type !== 'positional') ?? null;

/** One fight's cards: the type's cards not learned yet, the closest to learned first */
export function fightCards(cards: Card[], type: BlunderType, progress: Progress, size = 8) {
	return cards
		.filter((card) => blunderType(card) === type && hitsLeft(card, progress) > 0)
		.sort((a, b) => hitsLeft(a, progress) - hitsLeft(b, progress) || b.endTime - a.endTime)
		.slice(0, size);
}

/** Hearts at the start of a fight: lose them all and you retreat */
export const HEARTS = 3;
