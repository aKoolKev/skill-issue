// Grading a move played on a blunder card. The engine's move is one good answer, not the only
// one: often two or three moves win just as well, and the analysis runs shallow, so it may have
// picked any of them. A move the engine hasn't seen gets checked, and it counts as right when it
// keeps the winning chances close to what the position was worth.
import { Chess } from 'chess.js';
import { uciToSan, type Card } from './analysis';
import { Engine, winChance, type SearchLimits } from './engine';

/** A move this close (on 0–1 winning chances) to the position's value is as good as the best */
export const GOOD_ENOUGH = 0.05;

/** A bit deeper than the analysis (depth 12, 400 ms): one move, and the player is waiting on it */
const LIMITS: SearchLimits = { depth: 14, movetime: 800 };

export type Verdict =
	/** The engine's own move */
	| 'best'
	/** Another move that's just as good */
	| 'also-good'
	| 'wrong';

/** Whether a move leaving `after` winning chances is as good as the best one, worth `best` */
export const isGoodEnough = (best: number, after: number) => after >= best - GOOD_ENOUGH;

/** Same move, ignoring the promotion piece (the board always promotes to a queen) */
const same = (a: string, b: string) => a.slice(0, 4) === b.slice(0, 4);

/**
 * What's known without the engine: the engine's move, the move played in the game, giving up
 * (an empty move), or a move that ends the game. Otherwise the position after the move, for the
 * engine to score.
 */
export function quickVerdict(card: Card, uci: string): Verdict | { fen: string } {
	if (!uci) return 'wrong';
	if (same(uci, card.bestUci)) return 'best';
	if (same(uci, card.playedUci)) return 'wrong';
	const chess = new Chess(card.fen);
	try {
		chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
	} catch {
		return 'wrong';
	}
	if (chess.isCheckmate()) return 'also-good';
	if (chess.isDraw()) return isGoodEnough(card.before, 0.5) ? 'also-good' : 'wrong';
	return { fen: chess.fen() };
}

// One engine for every card checked on this page, started the first time it's needed
let engine: Engine | undefined;

export interface Graded {
	verdict: Verdict;
	/**
	 * For a wrong move: how the opponent punishes it, in SAN, starting with their reply (the
	 * "Why it fails" walkthrough in CardDrill). The game's move uses the line saved at analysis;
	 * a new wrong move gets the engine's line from this check. Empty when there's none.
	 */
	refutation: string[];
}

/** Grades `uci` on `card`, asking the engine when the answer isn't known already */
export async function grade(card: Card, uci: string): Promise<Graded> {
	const quick = quickVerdict(card, uci);
	if (typeof quick === 'string') {
		// Giving up or playing the game's move: the line from the analysis shows what happened
		const known = quick === 'wrong' && (!uci || same(uci, card.playedUci));
		return { verdict: quick, refutation: known ? (card.refutation ?? []) : [] };
	}
	engine ??= new Engine();
	const evaluation = await engine.evaluate(quick.fen, LIMITS);
	// The score is from the opponent's side: they're to move after ours
	const after = 1 - winChance(evaluation.score);
	if (isGoodEnough(card.before, after)) return { verdict: 'also-good', refutation: [] };
	return { verdict: 'wrong', refutation: uciToSan(quick.fen, evaluation.pv) };
}
