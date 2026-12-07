// XP, combos and levels: a score that grows as you get things right, so a session feels like a
// run worth finishing well. Points only come from right answers, never from time spent.
import type { CardProgress } from './review';

/** Points before the combo multiplier */
export const POINTS = {
	/** A blunder card answered right */
	card: 10,
	/** ...the first time it's ever been seen */
	firstTry: 5,
	/** ...after missing it before: the mistake is being unlearned */
	comeback: 10,
	/** An opening line played with no mistakes */
	line: 25,
	/** Beating Past You in a rematch ($lib/rematch.ts) */
	rematch: 40,
	/** Finishing a boss fight's round with a heart left, and beating the boss outright */
	round: 25,
	bossDefeated: 100
};

/** Every 3 right answers in a row raise the multiplier by one, up to x5 */
const COMBO_STEP = 3;
const MAX_MULTIPLIER = 5;

/** The multiplier with `combo` right answers in a row already */
export const multiplier = (combo: number) =>
	Math.min(1 + Math.floor(combo / COMBO_STEP), MAX_MULTIPLIER);

/** Points for a card answer (before the multiplier), from its progress before this answer */
export function cardPoints(previous: CardProgress | undefined, right: boolean) {
	if (!right) return 0;
	let points = POINTS.card;
	if (!previous) points += POINTS.firstTry;
	else if (previous.right < previous.seen) points += POINTS.comeback;
	return points;
}

/** One session's run: XP earned, right answers in a row, and the best row */
export interface Run {
	xp: number;
	combo: number;
	best: number;
	/** The last answer's points, for the "+15" next to the meter */
	last: number;
}

export const NEW_RUN: Run = { xp: 0, combo: 0, best: 0, last: 0 };

/** The run after an answer worth `points` (0 for a wrong answer, which resets the combo) */
export function scoreAnswer(run: Run, right: boolean, points: number): Run {
	if (!right) return { ...run, combo: 0, last: 0 };
	const gained = points * multiplier(run.combo);
	const combo = run.combo + 1;
	return { xp: run.xp + gained, combo, best: Math.max(run.best, combo), last: gained };
}

/** Level 1 needs 100 XP to reach level 2, and each level after needs 50 more than the last */
export const toNext = (level: number) => 100 + 50 * (level - 1);

/** The level for a total, with the XP into it and needed for the next */
export function levelOf(total: number) {
	let level = 1;
	let left = Math.max(0, total);
	while (left >= toNext(level)) {
		left -= toNext(level);
		level += 1;
	}
	return { level, into: left, needed: toNext(level) };
}
