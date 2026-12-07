// How the clock shapes your blunders: are they made when you're low on time, or when you move
// too fast with time to spare? Compared per 100 moves against your moves the rest of the time,
// over the games the engine has checked (only those have cards). Shown on the Blunders page.
import type { Card } from './analysis';
import type { Game } from './games';

/** Low on time: under this share of the starting clock, or under LOW_SECONDS */
export const LOW_SHARE = 0.1;
export const LOW_SECONDS = 10;
/** A fast move: played in under this many seconds, with time to spare... */
export const FAST_SECONDS = 2;
/** ...after the opening, where quick moves are book moves, not rushed ones */
export const OPENING_PLIES = 16;

export type Situation = 'low' | 'fast' | 'calm';

/** Seconds on the mover's clock before the move at `ply`, or null if the game has no clock */
export function timeBefore(game: Game, ply: number): number | null {
	const clock = game.clock;
	if (!clock) return null;
	if (ply < 2) return clock.base;
	return clock.left[ply - 2] ?? null;
}

/** The situation a move at `ply` was played in */
export function situation(game: Game, ply: number): Situation | null {
	const clock = game.clock;
	const before = timeBefore(game, ply);
	if (!clock || before === null || clock.left[ply] === undefined) return null;
	if (before < Math.max(LOW_SECONDS, clock.base * LOW_SHARE)) return 'low';
	const spent = before - clock.left[ply] + clock.increment;
	if (ply >= OPENING_PLIES && spent < FAST_SECONDS) return 'fast';
	return 'calm';
}

export interface ClockStats {
	/** Checked games with clock times */
	games: number;
	moves: Record<Situation, number>;
	blunders: Record<Situation, number>;
}

/** Your moves and blunders in each situation, over the checked games that have clocks */
export function clockStats(games: Game[], checked: Set<string>, cards: Card[]): ClockStats {
	const stats: ClockStats = {
		games: 0,
		moves: { low: 0, fast: 0, calm: 0 },
		blunders: { low: 0, fast: 0, calm: 0 }
	};
	const blunderPlies = new Set(cards.map((card) => `${card.gameId}#${card.ply}`));
	for (const game of games) {
		if (!game.clock || !checked.has(game.id)) continue;
		stats.games += 1;
		const first = game.color === 'white' ? 0 : 1;
		for (let ply = first; ply < game.moves.length; ply += 2) {
			const where = situation(game, ply);
			if (!where) continue;
			stats.moves[where] += 1;
			if (blunderPlies.has(`${game.id}#${ply}`)) stats.blunders[where] += 1;
		}
	}
	return stats;
}

/** Blunders per 100 moves in a situation, or null with too few moves to say */
export function per100(stats: ClockStats, where: Situation, minMoves = 20): number | null {
	const moves = stats.moves[where];
	return moves >= minMoves ? (stats.blunders[where] / moves) * 100 : null;
}

export interface ClockAdvice {
	situation: Situation;
	/** How many times as often you blunder there as with time to think */
	times: number;
	headline: string;
	tip: string;
}

/** The clock habits worth fixing: blundering at least 1.5× as often, with a few blunders to go on */
export function clockAdvice(stats: ClockStats): ClockAdvice[] {
	const calm = per100(stats, 'calm');
	if (!calm) return [];
	const out: ClockAdvice[] = [];
	const low = per100(stats, 'low');
	if (low !== null && stats.blunders.low >= 2 && low >= calm * 1.5) {
		const times = low / calm;
		out.push({
			situation: 'low',
			times,
			headline: `You blunder ${times.toFixed(1)}× as often when you’re low on time.`,
			tip: 'Play time controls with an increment (3+2 rather than 3+0), and keep a budget: aim to have half your clock left by move 20, so the endgame isn’t played on fumes.'
		});
	}
	const fast = per100(stats, 'fast');
	if (fast !== null && stats.blunders.fast >= 2 && fast >= calm * 1.5) {
		const times = fast / calm;
		out.push({
			situation: 'fast',
			times,
			headline: `Moves you play in under ${FAST_SECONDS} seconds, with time on the clock, go wrong ${times.toFixed(1)}× as often.`,
			tip: 'Before you move, take two seconds for a blunder check: what does their last move attack, and what does your move leave undefended?'
		});
	}
	return out.sort((a, b) => b.times - a.times);
}
